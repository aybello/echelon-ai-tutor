import express from 'express';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { registerBlogSsrRoutes } from './blogSsr';
import { canadianJournal } from './canadianJournal';
import { getDb } from './db';
vi.mock('./db', () => ({ getDb: vi.fn(async () => ({ select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) })) }));

describe('public blog legacy entry addresses', () => {
  it('redirects old public URLs to their fixed canonical paths before DB lookup and keeps real 404s', async () => {
    const app = express(); registerBlogSsrRoutes(app, false);
    const srv = createServer(app); srv.listen(0, '127.0.0.1'); await once(srv, 'listening');
    try {
      const a = srv.address(); if (!a || typeof a === 'string') throw new Error('no test port');
      const url = `http://127.0.0.1:${a.port}/blog/`;
      for (const [from, to] of [
        ['eocp-wastewater-operator-certification-ontario-guide', 'owwco-wastewater-operator-certification-ontario-guide'],
        ['water-operator-salary-canada-by-province-2025', 'water-operator-salary-canada-by-province-2026'],
      ]) {
        const res = await fetch(url + from, { redirect: 'manual' });
        expect(res.status).toBe(301); expect(res.headers.get('location')).toBe('/blog/' + to);
      }
      for (const post of canadianJournal) {
        const res = await fetch(url + post.slug);
        expect(res.status).toBe(200);
        const html = await res.text();
        expect(html).toContain(post.content);
        expect(html).toContain(`href="https://echeloninstitute.ca/blog/${post.slug}"`);
        expect(html.match(/<h1\b/g)).toHaveLength(1);
        expect(html).toContain('"@type":"BlogPosting"');
      }
      expect(getDb).not.toHaveBeenCalled();
      expect((await fetch(url + 'missing-article-fixture')).status).toBe(404);
      expect(getDb).toHaveBeenCalledOnce();
    } finally { srv.closeAllConnections(); await new Promise<void>((ok, fail) => srv.close(e => e ? fail(e) : ok())); }
  });
});
