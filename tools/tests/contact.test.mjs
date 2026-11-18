// /contact: seller details come only from secrets, and the page is closed to search, AI and archive crawlers.
// Run: node --test tools/tests/contact.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { onRequestGet, isBlockedAgent } from '../../functions/contact.js';

const env = { SELLER_NAME: 'Test Seller', SELLER_ADDRESS: 'Example St 1/2|00-000 Town|Poland', SELLER_EMAIL: 'hello@example.com' };
const req = (ua) => new Request('https://cosmicuniversum.com/contact', { headers: { 'user-agent': ua } });
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

test('a browser sees the details, with noindex everywhere', async () => {
  const r = await onRequestGet({ request: req(BROWSER), env });
  const html = await r.text();
  assert.equal(r.status, 200);
  assert.match(html, /Test Seller<\/strong><br>Example St 1\/2<br>00-000 Town<br>Poland/);
  assert.match(r.headers.get('x-robots-tag'), /noindex.*nofollow.*noarchive.*noai/);
  assert.match(html, /<meta name="robots" content="noindex/);
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
});

test('search engines, AI crawlers and archives get 403 without details', async () => {
  for (const ua of ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    'Mozilla/5.0 (compatible; PerplexityBot/1.0)', 'CCBot/2.0 (https://commoncrawl.org/faq/)',
    'Mozilla/5.0 (compatible; bingbot/2.0)', 'Mozilla/5.0 (compatible; archive.org_bot)', 'meta-externalagent/1.1']) {
    const r = await onRequestGet({ request: req(ua), env });
    assert.equal(r.status, 403, ua);
    assert.doesNotMatch(await r.text(), /Test Seller|Example St/);
  }
  assert.equal(isBlockedAgent(BROWSER), false);
});

test('missing secrets: no details, no crash', async () => {
  const r = await onRequestGet({ request: req(BROWSER), env: {} });
  assert.equal(r.status, 503);
  assert.doesNotMatch(await r.text(), /undefined/);
});

test('values are HTML-escaped', async () => {
  const r = await onRequestGet({ request: req(BROWSER), env: { ...env, SELLER_NAME: '<script>x</script>' } });
  assert.doesNotMatch(await r.text(), /<script>x/);
});

test('robots.txt keeps crawlers off /contact and AI crawlers off legal pages', async () => {
  const txt = await readFile(new URL('../../public/robots.txt', import.meta.url), 'utf8');
  const star = txt.split('User-agent: *')[1].split('\n\n')[0];
  assert.match(star, /Disallow: \/contact/);
  for (const bot of ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'PerplexityBot']) assert.match(txt, new RegExp(`User-agent: ${bot}`));
  assert.match(txt, /Disallow: \/privacy/);
});
