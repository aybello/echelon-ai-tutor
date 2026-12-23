import { describe, expect, it } from 'vitest';
import { MAILING_ADDRESS, renderEchelonEmail } from './emailDesign';

const logo='https://echeloninstitute.ca/manus-storage/public/echelon-logo_fc908199.png';

describe('approved navy and white email shell', () => {
  it('uses the original PNG and fluid inline-styled presentation tables', () => {
    const html=renderEchelonEmail({headingHtml:'Existing heading',bodyHtml:'<p>Existing body</p>',footerHtml:'<p>Existing footer</p>'});
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('name="viewport" content="width=device-width, initial-scale=1"');
    expect(html).toContain('name="color-scheme" content="light only"');
    expect(html.split(logo)).toHaveLength(2);
    expect(html).toContain('alt="" width="40" height="38"');
    expect(html).toContain('max-width:600px;table-layout:fixed;');
    expect(html).toContain('width="600" align="center"');
    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('background-color:#0F172A;color:#FFFFFF;');
    expect(html).toContain('background-color:#FFFFFF;color:#1E293B;');
    expect(html).toContain('background-color:#F8FAFC;color:#475569;');
    expect(html).toContain('font-size:27px;line-height:35px;');
    expect(html).toContain('font-size:17px;line-height:1.65;');
    expect(html).toContain('font-size:14px;line-height:24px;');
    expect(html).not.toMatch(/linear-gradient|<script|<svg|@import/);
  });

  it('preserves trusted caller markup, escaped values, real links and reading order', () => {
    const before='<p>Existing overline &amp; details</p>';
    const heading='Existing &lt;heading&gt;';
    const body='<p>CA$249.00, June 15, 2027. 123456</p><a href="https://example.invalid/claim?token=SYNTHETIC_ONLY&amp;source=email">Activate</a>';
    const footer='<p>Access begins at activation.</p><a href="https://example.invalid/unsubscribe?token=SYNTHETIC_ONLY">Unsubscribe</a>';
    const html=renderEchelonEmail({beforeHeadingHtml:before,headingHtml:heading,bodyHtml:body,footerHtml:footer,titleHtml:'Existing title'});
    for (const value of [before,heading,body,footer,'<title>Existing title</title>']) expect(html).toContain(value);
    expect(html.indexOf(before)).toBeLessThan(html.indexOf(heading));
    expect(html.indexOf(heading)).toBeLessThan(html.indexOf(body));
    expect(html.indexOf(body)).toBeLessThan(html.indexOf(footer));
    expect(html.match(/<a /g)).toHaveLength(2);
  });

  it('names the sender and its mailing address in every footer', () => {
    expect(renderEchelonEmail({headingHtml:'Heading',bodyHtml:'Body',footerHtml:'<p>Footer</p>'})).toContain(MAILING_ADDRESS);
  });

  it('does not invent footer content or contact destinations', () => {
    const html=renderEchelonEmail({headingHtml:'Heading',bodyHtml:'Body',footerHtml:''});
    expect(html).toContain('<title>Echelon Institute</title>');
    expect(html).not.toContain('border-top:1px solid #E2E8F0');
    expect(html).not.toContain('mailto:');
    expect(html).not.toContain('href=');
  });
});
