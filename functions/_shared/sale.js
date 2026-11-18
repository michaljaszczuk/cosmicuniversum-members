// Payhip payments: webhook checks, the email index that links a payment to its order form,
// and the "order is paid" step. Payhip docs: https://help.payhip.com/article/115-webhooks
//
// Payhip's `signature` is sha256(API key) in hex, the same for every event and not tied to the
// payload, so it only proves the sender knows the API key. The webhook URL also carries our own
// secret key, and every paid event is checked for product and price before anything changes.
import { addAlert, moveOrder, randomId } from "./shop.js";

export const CLAIM_TTL = 14 * 86400000;

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const normEmail = (e) => String(e || "").trim().toLowerCase();

/** Key prefix of the email index (no email in clear in key names). */
export async function emailPrefix(email) {
  return `emails/${await sha256Hex(normEmail(email))}/`;
}

/** True when the payload's signature is sha256(PAYHIP_API_KEY). */
export async function signatureOk(payload, apiKey) {
  if (!apiKey || typeof payload?.signature !== "string") return false;
  const want = await sha256Hex(String(apiKey).trim());
  const got = payload.signature.trim().toLowerCase();
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

/** The item for our product, matched by Payhip product id, key or permalink. */
export function ourItem(payload, productId) {
  const items = Array.isArray(payload?.items) ? payload.items : [];
  const want = String(productId || "");
  if (!want) return null;
  return items.find((it) => [it?.product_id, it?.product_key, it?.product_permalink].map((v) => String(v ?? "")).includes(want)) ?? null;
}

/** Allowed prices in cents from PAYHIP_ALLOWED_CENTS ("899,1499,0"); null = any price. */
export function allowedCents(env) {
  const raw = String(env.PAYHIP_ALLOWED_CENTS || "").trim();
  if (!raw) return null;
  return raw.split(",").map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n >= 0);
}

/**
 * Move a pending order to PAID for a checked payment.
 * @param {{key:string, id:string, email:string, price:number, currency:string}} sale
 */
export async function settle(env, order, sale, now) {
  const emailMismatch = normEmail(sale.email) !== normEmail(order.email);
  await moveOrder(env.FILES, order, "paid", {
    sale_id: sale.id, paidVia: "payhip", paidAt: new Date(now).toISOString(), test: false,
    beta: sale.price === 0, price: sale.price, currency: sale.currency, emailMismatch,
  });
  await env.FILES.put(sale.key, JSON.stringify({ id: order.id }));
  await env.FILES.delete(`${await emailPrefix(order.email)}${order.id}`);
  if (emailMismatch) {
    await addAlert(env.FILES, `Order ${order.id}: the Payhip email differs from the form email. The report goes to the form email.`, now);
  }
}

/**
 * A paid sale with no order form yet: keep it as a claim and ask the customer (by email, through
 * the worker) to fill in the form with a one-time link. Returns the claim token.
 */
export async function openClaim(env, sale, now) {
  const token = randomId(32);
  const at = new Date(now).toISOString();
  await env.FILES.put(`claims/${token}.json`, JSON.stringify({
    token, saleKey: sale.key, saleId: sale.id, email: sale.email, price: sale.price, currency: sale.currency,
    createdAt: at, expiresAt: new Date(now + CLAIM_TTL).toISOString(),
  }), { customMetadata: { at } });
  await env.FILES.put(sale.key, JSON.stringify({ claim: token }));
  await env.FILES.put(`claimmail/${now}-${randomId(6)}.json`, JSON.stringify({ email: sale.email, token, at }));
  return token;
}
