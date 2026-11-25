// POST /api/report/payhip (Payhip webhook) and the claim path of /api/report/order. Demo data only.
// Run: node --test tools/tests/shop-payhip.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { onRequestPost as webhook } from '../../functions/api/report/payhip.js';
import { onRequestPost as postOrder } from '../../functions/api/report/order.js';
import { putOrder } from '../../functions/_shared/shop.js';
import { emailPrefix } from '../../functions/_shared/sale.js';
import { searchPlaces } from '../../public/report/js/places.js';
import { makeCtx, makeEnv, PING } from './shop/ctx.mjs';

const SIG = createHash('sha256').update('test-payhip-api-key').digest('hex');
const ID = 'abcdefghij0123456789';
const ID2 = 'zzzzzzzzzz0123456789';

const paidEvent = (over = {}) => ({
  id: 'TX123', email: 'Alex@Example.com ', currency: 'USD', price: 899, vat_applied: false,
  items: [{ product_id: '111', product_name: 'Six-system birth reading', product_key: 'AbCd1', product_permalink: 'AbCd1', quantity: '1' }],
  payment_type: 'card', date: 1763467200, type: 'paid', signature: SIG, ...over,
});

async function withPending(env, id = ID, email = 'alex@example.com', createdAt = '2026-11-01T11:00:00.000Z') {
  await putOrder(env.FILES, { id, status: 'pending', createdAt, email, name: 'Alex', birth: { date: '1990-03-14' } });
  await env.FILES.put(`${await emailPrefix(email)}${id}`, '', { customMetadata: { at: createdAt } });
}
const send = (env, body, key = PING) => webhook(makeCtx({ method: 'POST', url: `https://cosmicuniversum.com/api/report/payhip?key=${encodeURIComponent(key)}`, body, env }));
const read = async (env, key) => (await env.FILES.get(key))?.json();
const alerts = async (env) => Promise.all(env.FILES.keys('alerts/').map(async (k) => (await read(env, k)).text));

test('wrong URL key or wrong signature: 403, nothing changes', async () => {
  const env = makeEnv();
  await withPending(env);
  assert.equal((await send(env, paidEvent(), 'wrong')).status, 403);
  assert.equal((await send(env, paidEvent({ signature: 'f'.repeat(64) }))).status, 403);
  assert.ok(await read(env, `orders/pending/${ID}.json`));
  assert.equal(env.FILES.keys('orders/paid/').length, 0);
  assert.equal((await alerts(env)).length, 1); // the bad signature is reported to the owner
});

test('paid event: the pending order with the same email becomes paid (case and spaces ignored)', async () => {
  const env = makeEnv();
  await withPending(env);
  assert.equal((await send(env, paidEvent())).status, 200);
  const o = await read(env, `orders/paid/${ID}.json`);
  assert.equal(o.sale_id, 'TX123');
  assert.equal(o.paidVia, 'payhip');
  assert.equal(o.price, 899);
  assert.equal(o.beta, false);
  assert.equal(o.emailMismatch, false);
  assert.deepEqual(await read(env, 'sales/payhip-TX123.json'), { id: ID });
  assert.deepEqual(env.FILES.keys('emails/'), []);
  assert.deepEqual(await alerts(env), []);
});

test('the same event twice pays only once', async () => {
  const env = makeEnv();
  await withPending(env);
  await withPending(env, ID2, 'alex@example.com', '2026-11-01T11:30:00.000Z');
  await send(env, paidEvent());
  await send(env, paidEvent());
  assert.equal(env.FILES.keys('orders/paid/').length, 1);
});

test('two unpaid orders with one email: the newest is paid, the owner is told', async () => {
  const env = makeEnv();
  await withPending(env, ID, 'alex@example.com', '2026-11-01T10:00:00.000Z');
  await withPending(env, ID2, 'alex@example.com', '2026-11-01T11:00:00.000Z');
  await send(env, paidEvent());
  assert.ok(await read(env, `orders/paid/${ID2}.json`));
  assert.ok(await read(env, `orders/pending/${ID}.json`));
  assert.match((await alerts(env))[0], /newest of 2/);
});

test('another product, a wrong price or no email: nothing is paid, the owner is told', async () => {
  for (const [over, file] of [
    [{ items: [{ product_id: '9', product_key: 'Other' }] }, false],
    [{ price: 100 }, true],
    [{ email: 'not-an-email' }, true],
  ]) {
    const env = makeEnv({ PAYHIP_ALLOWED_CENTS: '899,1499,0' });
    await withPending(env);
    assert.equal((await send(env, paidEvent(over))).status, 200);
    assert.equal(env.FILES.keys('orders/paid/').length, 0, JSON.stringify(over));
    assert.equal(env.FILES.keys('orders/held/').length, file ? 1 : 0);
    assert.equal((await alerts(env)).length, 1);
  }
});

test('a 100% coupon (price 0) counts as a beta order', async () => {
  const env = makeEnv({ PAYHIP_ALLOWED_CENTS: '899,0' });
  await withPending(env);
  await send(env, paidEvent({ price: 0 }));
  assert.equal((await read(env, `orders/paid/${ID}.json`)).beta, true);
});

test('refund: the owner is told which order it was, nothing is deleted', async () => {
  const env = makeEnv();
  await withPending(env);
  await send(env, paidEvent());
  await send(env, paidEvent({ type: 'refunded' }));
  assert.match((await alerts(env)).at(-1), new RegExp(`refunded \\(order ${ID}\\)`));
  assert.ok(await read(env, `orders/paid/${ID}.json`));
});

test('subscription events are ignored', async () => {
  const env = makeEnv();
  assert.equal((await send(env, paidEvent({ type: 'subscription.created' }))).status, 200);
  assert.deepEqual(env.FILES.keys(), []);
});

// --- claim: paid before filling in the form ---

const diskFetch = async (u) => {
  try { return { ok: true, status: 200, json: async () => JSON.parse(await readFile(`public${u}`, 'utf8')) }; }
  catch { return { ok: false, status: 404 }; }
};
const krakow = (await searchPlaces('krakow', { fetch: diskFetch })).find((p) => p.country === 'PL');
const turnstileOk = async () => new Response(JSON.stringify({ success: true }));
const form = (over = {}) => ({
  name: 'Alex', birthName: 'Alexandra Maria Nowak', email: 'alex@example.com', date: '1990-03-14', time: '08:30', fold: null,
  place: { name: krakow.name, country: krakow.country, lat: krakow.lat, lon: krakow.lon },
  timeSource: 'record', sure: 15, riskAccepted: false, consentPrivacy: true, consentWaiver: true, turnstile: 'tok', ...over,
});

test('no order form yet: a claim and a "fill in your form" email are queued; the form link then makes a paid order', async () => {
  const env = makeEnv({ __fetch: turnstileOk });
  await send(env, paidEvent());
  const [claimKey] = env.FILES.keys('claims/');
  const claim = await read(env, claimKey);
  assert.match(claim.token, /^[a-z0-9]{32}$/);
  assert.deepEqual(await read(env, 'sales/payhip-TX123.json'), { claim: claim.token });
  const [mailKey] = env.FILES.keys('claimmail/');
  assert.equal((await read(env, mailKey)).token, claim.token);
  assert.match((await alerts(env))[0], /no order form yet/);

  const res = await postOrder(makeCtx({ method: 'POST', url: 'https://cosmicuniversum.com/api/report/order', body: form({ claim: claim.token }), env }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { paid: true });
  const [paidKey] = env.FILES.keys('orders/paid/');
  const o = await read(env, paidKey);
  assert.equal(o.sale_id, 'TX123');
  assert.deepEqual(await read(env, 'sales/payhip-TX123.json'), { id: o.id });
  assert.deepEqual(env.FILES.keys('claims/'), []);
  assert.deepEqual(env.FILES.keys('orders/pending/'), []);

  // The link works once.
  const again = await postOrder(makeCtx({ method: 'POST', url: 'https://cosmicuniversum.com/api/report/order', body: form({ claim: claim.token }), env }));
  assert.equal(again.status, 410);
});

test('an unknown or malformed claim is refused before anything is saved', async () => {
  const env = makeEnv({ __fetch: turnstileOk });
  for (const claim of ['x'.repeat(32), '../../orders/paid/x', 'short']) {
    const res = await postOrder(makeCtx({ method: 'POST', url: 'https://cosmicuniversum.com/api/report/order', body: form({ claim }), env }));
    assert.equal(res.status, 410);
  }
  assert.deepEqual(env.FILES.keys(), []);
});
