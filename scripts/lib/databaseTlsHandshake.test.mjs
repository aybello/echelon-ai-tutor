import '../test-safety.cjs';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import net from 'node:net';
import tls from 'node:tls';
import { once } from 'node:events';
import { databasePoolOptions } from '../../server/_core/databaseTls.ts';
import { activeScriptConnection } from './activeScriptConnection.mjs';
import { parseMySqlUrl } from './externalDatabaseMigration.mjs';

const require = createRequire(import.meta.url);
const root = dirname(require.resolve('mysql2/package.json'));
const driver = file => require(join(root, 'lib', file));
const BaseConnection = driver('base/connection.js');
const ConnectionConfig = driver('connection_config.js');
const ClientHandshake = driver('commands/client_handshake.js');
const Handshake = driver('packets/handshake.js');
const PacketParser = driver('packet_parser.js');
const flags = driver('constants/client.js');
const capabilities = flags.LONG_PASSWORD | flags.PROTOCOL_41 | flags.SECURE_CONNECTION | flags.PLUGIN_AUTH | flags.SSL;
let directory, ca, trusted, wrong, otherCa;

before(() => {
  directory = mkdtempSync(join(tmpdir(), 'echelon-tls-'));
  const openssl = (...args) => execFileSync('openssl', args, { cwd: directory, stdio: 'ignore' });
  for (const name of ['ca', 'other-ca']) {
    openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${name}.key`, '-out', `${name}.pem`, '-days', '1', '-subj', `/CN=Echelon synthetic ${name}`);
  }
  for (const [name, host] of [['trusted', 'db.echelon.test'], ['wrong', 'other.echelon.test']]) {
    openssl('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${name}.key`, '-out', `${name}.csr`, '-subj', `/CN=${host}`);
    writeFileSync(join(directory, `${name}.ext`), `subjectAltName=DNS:${host}\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n`);
    openssl('x509', '-req', '-in', `${name}.csr`, '-CA', 'ca.pem', '-CAkey', 'ca.key', '-CAcreateserial', '-out', `${name}.pem`, '-days', '1', '-extfile', `${name}.ext`);
  }
  ca = readFileSync(join(directory, 'ca.pem'), 'utf8');
  otherCa = readFileSync(join(directory, 'other-ca.pem'), 'utf8');
  const context = name => tls.createSecureContext({ key: readFileSync(join(directory, `${name}.key`)), cert: readFileSync(join(directory, `${name}.pem`)), minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2' });
  trusted = context('trusted');
  wrong = context('wrong');
});
after(() => { if (directory) rmSync(directory, { recursive: true, force: true }); });

// Exercise installed mysql2's real greeting parser, SSLRequest writer, TLS
// upgrade and credential writer without constructing a database client. The
// mandatory safety guard remains installed; only literal loopback ephemeral
// sockets are opened. No SQL, real accounts or database server are involved.
async function fixture(secureContext, action) {
  const sockets = new Set();
  const server = net.createServer(socket => {
    sockets.add(socket);
    socket.on('error', () => {});
    const hello = new Handshake({ protocolVersion: 10, serverVersion: '8.0.0-synthetic', capabilityFlags: capabilities, connectionId: 1, characterSet: 45, statusFlags: 2, authPluginData1: Buffer.alloc(8, 1), authPluginData2: Buffer.alloc(12, 2) }).toPacket(0);
    hello.writeHeader(0);
    socket.write(hello.buffer);
    let request = Buffer.alloc(0);
    const upgrade = chunk => {
      request = Buffer.concat([request, chunk]);
      if (request.length < 36) return;
      socket.pause();
      socket.removeListener('data', upgrade);
      assert.equal(request.readUIntLE(0, 3), 32, 'MySQL SSLRequest is the only plaintext client packet');
      assert.ok(request.readUInt32LE(4) & flags.SSL);
      if (request.length > 36) socket.unshift(request.subarray(36));
      const secure = new tls.TLSSocket(socket, { isServer: true, secureContext });
      sockets.add(secure);
      secure.on('error', () => {});
      const parser = new PacketParser(credentials => {
        assert.equal(credentials.sequenceId, 2, 'encrypted credentials follow SSLRequest');
        secure.write(Buffer.from([7, 0, 0, 3, 0, 0, 0, 2, 0, 0, 0]));
      });
      secure.on('data', data => parser.execute(data));
      secure.resume();
    };
    socket.on('data', upgrade);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { return await action(server.address().port); }
  finally {
    for (const socket of sockets) socket.destroy();
    await new Promise(resolve => server.close(resolve));
  }
}

function handshake(options, port) {
  return new Promise(resolve => {
    const raw = net.connect({ host: '127.0.0.1', port });
    const config = new ConnectionConfig(options);
    let complete = false;
    const finish = error => {
      if (complete) return;
      complete = true;
      clearTimeout(timer);
      const reused = connection.stream.isSessionReused?.() ?? false;
      connection.stream.destroy();
      raw.destroy();
      resolve({ error, reused });
    };
    const timer = setTimeout(() => finish(new Error('synthetic handshake timed out')), 2000);
    const connection = {
      config, stream: raw, sequenceId: 1,
      write(buffer) { this.stream.write(buffer); },
      writePacket: BaseConnection.prototype.writePacket,
      _bumpSequenceId: BaseConnection.prototype._bumpSequenceId,
      startTLS: BaseConnection.prototype.startTLS,
      _handleNetworkError: finish,
    };
    const command = new ClientHandshake(config.clientFlags);
    command.on('error', finish);
    let greeted = false;
    connection.packetParser = new PacketParser(packet => {
      if (!greeted) {
        greeted = true;
        command.handshakeInit(packet, connection);
      } else {
        assert.equal(packet.peekByte(), 0, 'synthetic MySQL server acknowledged encrypted credentials');
        finish();
      }
    });
    raw.on('error', finish);
    raw.on('data', data => connection.packetParser.execute(data));
  });
}

const builders = {
  runtime: (url, certificate) => databasePoolOptions(url, { caCertificate: certificate, requireTls: true }),
  activeScript: (url, certificate) => activeScriptConnection({ DATABASE_CUTOVER_USE_EXTERNAL_TARGET: 'true', EXTERNAL_DATABASE_URL: url, EXTERNAL_DATABASE_CA: certificate, DATABASE_CUTOVER_TARGET_DATABASE: 'echelon_ci' }).options,
  migration: (url, certificate) => parseMySqlUrl(url, { caCertificate: certificate, requireTls: true }),
};
const url = port => `mysql://synthetic:fixture-only@db.echelon.test:${port}/echelon_ci?ssl-mode=VERIFY_IDENTITY`;

test('CA fail-closed behavior and existing active-script selection gates remain intact', () => {
  assert.throws(() => databasePoolOptions(url(12345), { requireTls: true }), /DATABASE_SSL_CA/);
  assert.throws(() => builders.runtime(url(12345), 'invalid CA'), /PEM certificate/);
  assert.throws(() => builders.activeScript(url(12345), 'invalid CA'), /CA certificate is invalid/);
  assert.throws(() => builders.migration(url(12345), 'invalid CA'), /PEM CA certificate/);
  assert.throws(() => activeScriptConnection({ DATABASE_CUTOVER_USE_EXTERNAL_TARGET: 'true' }), /configuration is incomplete/);
  const legacy = 'mysql://synthetic:fixture-only@127.0.0.1/echelon_ci';
  assert.equal(activeScriptConnection({ DATABASE_URL: legacy }).options, legacy);
});

for (const [name, build] of Object.entries(builders)) {
  test(`${name}: accepts trusted matching hostname`, async () => {
    await fixture(trusted, async port => {
      const result = await handshake(build(url(port), ca), port);
      assert.ifError(result.error);
      assert.equal(result.reused, false);
    });
  });
  test(`${name}: rejects trusted wrong hostname`, async () => {
    await fixture(wrong, async port => {
      const result = await handshake(build(url(port), ca), port);
      assert.ok(result.error, 'wrong-host certificate must be rejected');
      assert.match(result.error.message, /Hostname\/IP does not match certificate/);
    });
  });
  test(`${name}: rejects untrusted certificate`, async () => {
    await fixture(trusted, async port => {
      const result = await handshake(build(url(port), otherCa), port);
      assert.ok(result.error, 'untrusted certificate must be rejected');
      assert.match(result.error.message, /unable to verify|self-signed|unable to get local issuer/i);
    });
  });
}

test('mysql2 resumes an accepted TLS 1.2 session with the same SSL object', async () => {
  await fixture(trusted, async port => {
    const options = builders.runtime(url(port), ca);
    const first = await handshake(options, port);
    const second = await handshake(options, port);
    assert.ifError(first.error);
    assert.ifError(second.error);
    assert.equal(first.reused, false);
    assert.equal(second.reused, true, 'must prove actual TLS resumption, not merely pooled socket reuse');
  });
});

test('mysql2 isolates cached verification-off sessions when identity verification is enabled', async () => {
  await fixture(wrong, async port => {
    const options = builders.runtime(url(port), ca);
    options.ssl.verifyIdentity = false; // fixture-only reproduction of old policy
    assert.ifError((await handshake(options, port)).error);
    options.ssl.verifyIdentity = true;
    const strict = await handshake(options, port);
    assert.ok(strict.error, 'verification-on must not reuse a wrong-host verification-off session');
    assert.match(strict.error.message, /Hostname\/IP does not match certificate/);
  });
});
