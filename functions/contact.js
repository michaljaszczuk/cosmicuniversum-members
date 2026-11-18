// /contact: seller details required by law (Polish Act on Electronic Services, art. 5; consumer law)
// and by Stripe's website check. The street address is personal, so:
// - it is NOT in this public repo: it comes from Cloudflare secrets (SELLER_NAME, SELLER_ADDRESS,
//   SELLER_EMAIL), set by the owner with `wrangler pages secret put`;
// - every response tells search engines and AI crawlers not to index, cache, snippet or train on it;
// - known search, AI and archive crawlers get 403 without the details (they follow robots.txt too).
// A public page can never be 100% hidden: a scraper that lies about who it is can still read it.

const NO_INDEX = 'noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate, noai, noimageai';

// Lower-case parts of the User-Agent of search engines, AI crawlers and web archives.
export const BLOCKED_AGENTS = [
  'googlebot', 'google-inspectiontool', 'googleother', 'google-cloudvertexbot', 'storebot-google',
  'bingbot', 'bingpreview', 'msnbot', 'adidxbot', 'slurp', 'duckduckbot', 'duckassistbot', 'baiduspider',
  'yandex', 'seznambot', 'qwantify', 'qwantbot', 'petalbot', 'sogou', 'naver', 'yeti/', 'mojeekbot',
  'applebot', 'gptbot', 'chatgpt-user', 'oai-searchbot', 'claudebot', 'claude-user', 'claude-searchbot',
  'claude-web', 'anthropic-ai', 'ccbot', 'perplexitybot', 'perplexity-user', 'bytespider', 'tiktokspider',
  'meta-externalagent', 'meta-externalfetcher', 'facebookbot', 'facebookexternalhit', 'amazonbot',
  'cohere-ai', 'cohere-training-data-crawler', 'mistralai-user', 'ai2bot', 'diffbot', 'youbot',
  'timpibot', 'imagesiftbot', 'omgili', 'webzio', 'velenpublicwebcrawler', 'kangaroo bot', 'panscient',
  'iaskspider', 'img2dataset', 'friendlycrawler', 'scrapy', 'archive.org_bot', 'ia_archiver',
  'semrushbot', 'ahrefsbot', 'mj12bot', 'dotbot', 'dataforseobot', 'barkrowler', 'blexbot',
];

export function isBlockedAgent(ua) {
  const s = String(ua || '').toLowerCase();
  return BLOCKED_AGENTS.some((b) => s.includes(b));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'x-robots-tag': NO_INDEX,
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

function page(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${NO_INDEX}">
<title>${title} | cosmic_universum</title>
<link rel="icon" href="/assets/favicon.ico" sizes="any">
<link rel="stylesheet" href="/assets/style.css">
</head>
<body>
<main>
${body}
  <p><a href="/">Back to the home page</a></p>
</main>
</body>
</html>
`;
}

export async function onRequestGet({ request, env }) {
  if (isBlockedAgent(request.headers.get('user-agent'))) {
    return new Response('Not available.', { status: 403, headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' } });
  }
  const name = env.SELLER_NAME, address = env.SELLER_ADDRESS, email = env.SELLER_EMAIL;
  if (!name || !address || !email) {
    return new Response(page('Contact', '  <h1>Contact</h1>\n  <p>This page is being set up. Please try again later.</p>'), { status: 503, headers: HEADERS });
  }
  // SELLER_ADDRESS: lines separated by "|" or new lines, e.g. "Street 1/2|00-000 Town|Poland".
  const lines = String(address).split(/\s*[|\n]\s*/).filter(Boolean).map(esc).join('<br>');
  const body = `  <h1>Contact and seller details</h1>
  <p>cosmic_universum (cosmicuniversum.com) sells astrology workbooks and personal astrology reports.
  It is run by a private person in Poland:</p>
  <p><strong>${esc(name)}</strong><br>${lines}</p>
  <p>Email: <a href="mailto:${esc(email)}">${esc(email)}</a><br>We answer within 2 working days.</p>
  <p>For orders, refunds and complaints, write to the email above. See also the
  <a href="/report/terms/">terms</a> and the <a href="/privacy">privacy policy</a>.</p>`;
  return new Response(page('Contact', body), { status: 200, headers: HEADERS });
}
