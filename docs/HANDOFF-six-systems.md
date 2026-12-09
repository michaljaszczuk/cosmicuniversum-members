# Handoff: six-system birth reading (the "digital product project"). Read this first.

Started 2026-11-18. Branch `feat/six-systems` (based on `feat/chart-tools`). Dev copy on the VPS:
`/home/dev/cosmic-dev`. NEVER develop in `/opt/cosmic/repo`: it is the live worker checkout.
The GitHub repo is PUBLIC: no birth data, no owner home address, no secrets in any file.

## RESUME HERE (updated 2026-12-09; last commit see `git log -1`)
SESSION 2026-12-09 (owner reviewing trial-reading-v2.pdf):
- Owner: the PDF must read on phone, tablet AND laptop. Answer given: A5 portrait is the one size that works on all
  three (phone fits width, tablet whole page, laptop book page). No change made; owner has not objected.
- Owner: Ingwaz must look like runedictionary.com (crossed form ᛝ), and runes must have ORIGINAL shapes, NOT font
  dependent. DONE: `tools/report/rune_draw.py` draws every rune as straight strokes (Runes flowable). Geometry: KB
  section 4 + Wikimedia Commons rune SVGs (list in the module docstring). Big box shows the drawn rune; the copy line
  keeps a real Unicode letter (rune_draw.LETTER).
- Owner: show every rune's other shapes so buyers stop the "that's not Elder/Younger Futhark" comments. DONE:
  "The shapes of your rune" panel right under the big rune: intro + 3-column table (Oldest runes / Viking Age /
  Early England, "Not used" when absent) + 1-4 sentences per rune. Data: runes-v3.json `shapes` (keys = rune_draw
  shape names). Sowilo shows BOTH old zigzags (3 and 4 lines) in the big box (owner: "use both symbols").
  Ingwaz big box = ing (crossed diamond); table shows the small old diamond too. Short-twig Viking forms left out.
  England sigel drawn as the sól shape from KB section 6 (not confirmed by a Commons file; flagged to owner).
- Review files sent: /home/dev/trial-run/rune-shapes-all-24.pdf (all 24 panels), trial-reading-v2.pdf (rune p. 28-29,
  70 pages), rune-texts-for-approval.md (shapes texts at the end). ALL rune texts still DRAFT until owner approves.
- Preview scripts (scratchpad, may be cleared): six/real.py <out.pdf> rebuilds v2 from /home/dev/trial-run JSON
  (run from /home/dev/cosmic-dev); shapes_sheet.py <out.pdf> builds the 24-rune sheet (run from tools/report).
- Removed tracked __pycache__ from git, added to .gitignore.
- STILL OPEN for the owner: approve rune texts (runes-v3: meaning, drawing, activate, shapes); answer on a neutral
  note about hate-group misuse of Othala and double Sowilo; theme tags; full-name form texts; layout labels below.

## 2026-12-08
OWNER 2026-12-08 after reading the trial PDF (/home/dev/trial-run/trial-reading.pdf): APPROVED the example reading
(AI text + layout + labels), with these change requests:
1. Cheng Gu: explain more clearly what it is and what it gives (new intro text, draft shown in chat).
2. Font too small on phones (audience 50+). Decide: phone-size pages vs bigger A4 vs two PDFs.
3. Clickable links in the PDF (contents, website).
4. Rune: big clear copyable glyph, plus ONE PAGE of education and proven facts per rune, 100% fact-checked
   (KB /home/dev/rune-research section 0 guardrails apply; every [KNOWN] fact needs a second source).
Theme tags + full-name form texts: still to confirm.
DONE same day (d5685dc): Cheng Gu intro APPROVED + built (glue chenggu.about); A5 pages, body 16 pt (~70 pages),
clickable contents + PDF bookmarks + footer "Contents" link + website links (owner: "all three"); rune shown 120 pt
in a box + copy line; rune page = name, meaning (5-6 sentences), modern labels, drawing ("no one right way"),
how to work with it (old sources + modern steps). Owner: only the buyer's rune is printed. Rune texts in
drafts/runes-v3.json are DRAFT (sources in _sources; Bray 1908 Hávamál and Uppsala Runforum checked 2026-12-08):
production refuses them until "APPROVED" is in _about. Review file sent: /home/dev/trial-run/rune-texts-for-approval.md.
Preview: /home/dev/trial-run/trial-reading-v2.pdf.

SESSION 2026-12-08: handoff step 4 (PDF) and step 5 (home page) BUILT. Still no API key, so no trial run yet.
- `build_report.build_six(facts, bundle, out)`: cover (wheel), Start here (disclaimer, birth data, reading at a
  glance), Where your systems agree (AI summary + shared-theme table), Western (trimmed core, same pieces as the
  old report), then the code-printed systems word for word with code tables (BaZi pillars + luck pillars, Vedic
  grahas + planet periods with the current one shaded, classic 4x4 Zi Wei chart, rune glyph), five-year window with
  each AI year text in a "THE YEAR'S THEME" card, glossary, About. No Chinese characters (no CJK font; English only).
  ~27 pages with gender, ~23 without. Preview with placeholder AI text: `/home/dev/trial-run/six-layout-preview.pdf`.
- `six_text.assemble` now also returns `glance` and `anchorYear`; `six_ai.shared_table`; worker bundle has `shared`;
  six-mode email attachment is `birth-reading.pdf`. Worker six mode now runs to the email (test updated). 165 Python tests pass.
- Home page: product block reusing the approved order-page text + "Order your reading" button. Order page
  title/meta and privacy note renamed to "six-system birth reading".
- NEW CUSTOMER TEXT AWAITING OWNER APPROVAL (layout labels): cover "SIX-SYSTEM BIRTH READING", "<name>'s birth
  reading"; "Your reading at a glance" lines (e.g. "Life path 9", "Bone weight 4 liang 3 qian", "Needs an exact birth
  time", "Day master Wu, Yang Earth", "Moon in Tula (Libra), nakshatra Chitra", "Life palace: ...", "Needs your
  gender"); "Where your systems agree", "SHARED THEME / WHERE IT SHOWS UP"; "Your closest aspects"; table heads;
  "You (day master)"; "(moving backwards)"; Zi Wei centre "Your Zi Wei chart. Each box is one area of your life.",
  "(no main star)", "ages X to Y"; "THE YEAR'S THEME"; "About this reading"; home page heading
  "Your six-system birth reading"; order page meta "Your birth date read through six traditions, in plain words,
  sent as a PDF to your email."
- Owner: Sender email templates still say "birth chart report" (docs/shop/EMAILS.md): update the subject/body
  to "birth reading" when setting up Sender.
- Remaining before launch: trial AI run (key in /home/dev/.trial-key), theme tags + form texts + layout labels
  approval, then step 6 (owner: Payhip product/webhook/API key/coupon, Sender claim template, Cloudflare secrets),
  coupon test order with REPORT_KIND=six, deploy.

## Earlier: 2026-11-26
SESSION 2026-11-26 (no code changes, setup only):
- The owner uses the Claude Code DESKTOP APP connected to this VPS over Tailscale (address and
  hostname: see Claude memory, kept out of this public repo). `!` shell commands do NOT work there (remote session). The owner has no
  separate terminal open by default; for root-only steps they must SSH in from their own computer (ssh to the VPS Tailscale address as root).
- GitHub: branch `feat/six-systems` PUSHED to origin (`michaljaszczuk/cosmicuniversum-members`) on 2026-11-26.
  Owner decision: the six-system code STAYS in this repo (same as the old chart report on `feat/chart-tools`).
  A GitHub token (owner upload) is saved for user dev in `~/.git-credentials` (git `credential.helper store`),
  so `git push` works from Claude's shell. Push only when the owner asks. Before each push, scan the diff for
  private data (home address, email, keys): the repo is PUBLIC. Root's own GitHub login does NOT work from here.
- Trial venv is READY: `/home/dev/trial-venv` (requirements installed).
- API key: root's login shell has NO `ANTHROPIC_API_KEY`, so `sudo -i` does not help. The auto-mode guard BLOCKS
  searching root files for the key: do not try again. Asked the owner for one of: (a) a separate test key with a small
  spending limit saved by the owner in `/home/dev/.trial-key` (one line, just the key; recommended), or (b) the path
  of the file that holds the main key.

NEXT ACTIONS, in order:
1. **Trial AI run.** If `/home/dev/.trial-key` exists:
   `cd /home/dev/cosmic-dev && ANTHROPIC_API_KEY="$(tr -d '\r\n' < /home/dev/.trial-key)" /home/dev/trial-venv/bin/python tools/shop/trial_run.py /home/dev/trial-run --draft`
   (never print the key). If not, ask the owner for the key file again.
   Then Claude reads `/home/dev/trial-run/trial.txt` (+ `trial-trace.txt` for validator/checker rounds, cost printed at the end), checks it against the writing rules, and shows the owner the summary + yearly themes + Western text in chat for approval. Fix prompts if needed. `--draft` only because the theme tags are not approved yet.
2. **Owner approval of the theme tags** `tools/report/drafts/themes-v1.json` (DRAFT; list was shown in chat 2026-11-25, owner has not answered yet). When approved: put "APPROVED by the owner <date>" in its `_about`.
3. **Owner approval of the new form texts** (full name at birth, DRAFT): label "Your full name at birth"; hint "Numerology reads the letters of your name. Write every first, middle and last name from your birth certificate."; error "Enter your full name at birth, as on your birth certificate."; server error "Enter your full name at birth, up to 120 letters."; privacy line "Your full name at birth, for the numerology part."; summary row "Full name at birth". Files: `public/report/index.html`, `js/order-form.js`, `js/order-page.js`, `privacy/index.html`, `functions/_shared/order-check.js`.
4. Then handoff step 4: new PDF layout `build_report.build_six(facts, bundle, path)` (bundle = {printed, western, six}, written by worker `six_steps`). Then steps 5-6.
- Tests 2026-11-25: 162 Python (`pytest tools/shop tools/report`, venv: python3 -m venv + pip install -r tools/shop/requirements.txt), 14 engine, all JS pass.
- DONE 2026-11-25: glue lines APPROVED. AI part built (not yet run against a real model):
  - `PROMPT.md` V4: Prompt 1/2 = Western, trimmed ticket (why.*, love/work, chartRuler, aspect.1-3); Prompt 3/4 = SIX writer/checker (summary + year.<YYYY>).
  - `themes.py`: shared themes (2+ systems) from the 14 tags: Sun sign, life path, rune (library.json) + day master, Moon nakshatra, Zi Wei Life palace stars (themes-v1). 60 random births: mostly 2 to 4 shared; the summary uses the top 3.
  - `six_ai.py`: `sources(reading)` = SOURCES for Prompt 3 (approved texts + facts only, no birth data), `check(six, content)` = validator (ids exist, names in cited sources, year sentences cite only their year, no unshared theme, years, style). `validate.style_errors` shared; `!` now rejected; `validate.check(..., required=SIX_WESTERN)`.
  - `pipeline.run_six_ai`, worker `REPORT_KIND=six` (default stays `chart` = old report): facts.mjs -> engines cli -> six_text -> Western AI -> six AI -> PDF. The PDF step raises "layout is not built yet" until step 4.
  - Owner decision 2026-11-25: numerology uses the FULL NAME AT BIRTH. New required form field `birthName` (form, order-check.js, privacy list, order summary); worker passes it to the engines (fallback: printed name). Form texts are DRAFT, awaiting owner approval.
  - `tools/shop/trial_run.py <out_dir> [--draft]`: one real AI run on a made-up birth (needs ANTHROPIC_API_KEY), writes trial.txt for the owner to read.
- OWNER DECISIONS 2026-11-25: (a) Western section = TRIMMED CORE: Big Three why.* answers, love/work, chartRuler, aspect.1-3 (no per-planet, points, moonPhase, retrograde, balance, clash, saturnReturn). (b) Cross-system summary = EXTEND the 14 approved theme tags to BaZi day masters, nakshatras, Zi Wei main stars (draft `drafts/themes-v1.json`, owner approves); code finds shared themes, AI only writes about those.
- Owner clarification 2026-11-25: the 'no lists of three' rule means rhetorical triads only (e.g. 'clarity, purpose and growth'). Plain structural descriptions like 'two before, the year itself and two after' are fine.
- Owner rule 2026-11-24: most readers do NOT know what a Rising sign is. Always define it ("the sign that was rising in the east when you were born"), repeat the short explanation in brackets a few times, and explain any special term (e.g. lagna) BEFORE its first use. Done: Vedic `position.lagna` + `noTime` (owner-requested edit of an approved file), glue `lagnaSign` = "So your lagna, your Rising sign, is Simha (Leo).", Vedic heading "Your Rising sign", Western Big Three intro + time check line + glossary entry in `build_report.py`, writer rule in `PROMPT.md`.
- Cheng Gu texts APPROVED: `tools/report/drafts/chenggu-v1.json` (print `title` + `gentle`, never `literal`).
- Numerology texts APPROVED by the owner 2026-11-24: `tools/report/drafts/numerology-v1.json`
  (6 position explanations; expression/soulUrge/personality/maturity x 12; birthday 1-31; personalYear 1-9). Sources in its `_sources`.
- Engine changes this session: personal year always 1-9 (9-year cycle); `birthday` is now `{ day, reduced }` (raw day 1-31, owner choice). 14 engine tests pass
  (`node --test engines/test/engines.test.ts`; running the folder form fails, use the file path).
- Writing rule for ALL customer text: 8th grade max, 8-16 word sentences, plain words, explain every term, humanizer rules from the first draft
  (no triads, no dashes, no filler), no exclamation points. Check reading grade and scan for three-item lists before sending a batch.
- BaZi texts APPROVED by the owner 2026-11-24: `tools/report/drafts/bazi-v1.json` (positions, 10 day masters, 5 elements stands/plenty/missing, strength, 12 animals, ten gods, 4 stars, clash/harmony; owner decided 2026-11-24: Seven Killings printed as 'The Challenger', Na Yin skipped, element 'plenty' at 4+ of 8 signs / 3+ of 6 without birth time, stored as `elementPlentyThreshold`).
- Vedic texts APPROVED by the owner 2026-11-24: `tools/report/drafts/vedic-v1.json` (positions, 27 nakshatras, 9 grahas, 9 dasha themes, dignity; owner decided 2026-11-24: rashi reuses Western sign texts as 'Mesha (Aries)', pada not shown).
- Zi Wei texts APPROVED by the owner 2026-11-24: `tools/report/drafts/ziwei-v1.json` (positions, 12 palaces, 14 main stars with printed labels, brightness in 3 groups, 4 transformations; softer labels kept, only 14 main stars shown).
- After Zi Wei: report pipeline (step 3 below). (27 nakshatras, 9 grahas, dashas), then Zi Wei (14 main stars, 12 palaces, 4 transformations). Two named sources per text; one batch per system for approval.

## The product
A paid PDF reading that REPLACES the old birth chart report. One birth input, read through six traditions:
Western astrology, BaZi (Four Pillars), Cheng Gu (bone weight), Numerology, Vedic astrology,
Zi Wei Dou Shu. Plus the birth rune (expanded) and a five-year window (anchor year, 2 before, 2 after).
Idea taken from github.com/shizhilya/yuan, which has NO licence and uses Swiss Ephemeris (AGPL):
everything here is a clean-room rebuild, English only. Sold via Payhip (not Gumroad), delivered by email.

## Owner decisions (2026-11-18)
- Payment: Payhip; Stripe verifies the account. Business website = cosmicuniversum.com.
- Order flow: form first, then the Payhip payment is matched by email. Paid with no form → one-time claim link.
- Price: $8.99 shown as "Launch price", later $14.99. Never a crossed-out "was $14.99" (EU Omnibus rule).
- Copy: "for entertainment and self-reflection only, not a prediction, not advice". The five-year window stays, as yearly themes.
- Cheng Gu verses: rewrite them GENTLY (traditional low-weight verses are harsh).
- Gender optional; if empty, skip BaZi luck pillars and the Zi Wei chart with a note.
- Cheng Gu: gentle texts APPROVED 2026-11-22 (`tools/report/drafts/chenggu-v1.json`); print `title` + `gentle`, never `literal`; say "attributed to Yuan Tiangang".
- Birth rune: expanded texts APPROVED (`tools/report/drafts/runes-v2.json`). Sowilo and Ingwaz show both forms (ᛊ/ᛋ, ᛜ/ᛝ) with the explanation.
  The rune table follows the owner's published Birth Rune Chart (Sowilo from 13 Feb). Calendar dates stay (not Sun degrees): checked, see below.
- Seller details: Michał Jaszczuk; the full address lives ONLY in Cloudflare secrets (SELLER_NAME/ADDRESS/EMAIL), shown on /contact.
  Pages with personal data must not be indexed by search engines or AI crawlers (done: noindex, robots.txt, 403 for bots).
- Deploys: the owner runs them with `!` (auto mode blocks production deploys). Prepare exact commands.

## Done (this branch)
1. **Engines** `engines/` (TypeScript, Node 22.18+ runs it directly, no deps). `node engines/src/cli.ts in.json out.json`,
   tests `node --test engines/test/engines.test.ts` (12 pass). Western (site buildChart + Placidus/equal option),
   BaZi, Chinese lunisolar calendar, Cheng Gu, Numerology, Vedic (Lahiri, nakshatra, Vimshottari), Zi Wei, birth rune,
   five-year window, per-system status. Accuracy vs Swiss Ephemeris / lunar-javascript / iztro: see `engines/README.md`.
   No Swiss Ephemeris shipped; test fixtures only. iztro brightness table credited in `engines/THIRD-PARTY-NOTICES.md`.
2. **Payhip** replaces Gumroad: `functions/api/report/payhip.js` (webhook), `functions/_shared/sale.js` (signature,
   email index `emails/<sha256>/<id>`, settle, claims), `order.js` (Payhip link, claim path), `cleanup.js`, inbox
   `claimmail/` → worker sends `SENDER_TPL_CLAIM`. Gumroad ping and `recheck` removed. Owner steps: `docs/shop/OWNER-CHECKLIST.md` section 1.
3. **Site/legal**: `/contact` (`functions/contact.js`, secrets only), `public/robots.txt`, stronger X-Robots-Tag in `_headers`,
   footer "Contact" links, terms rewritten for the new product (seller, entertainment-only, payment, disputes),
   privacy notes say Payhip. Order form: gender (optional), price, same-email note, claim mode.
4. Tests: 18 JS test files pass (`for f in tools/tests/*.test.mjs; do node --test $f; done`), 138 Python
   (`pytest tools/shop tools/report`, needs a venv with tools/shop/requirements.txt + pytest), 12 engine tests.

## DO NOT DEPLOY YET
The worker (`tools/shop/worker.py` → `tools/report/facts.mjs` + `pipeline.py` + `build_report.py`) still builds the OLD
Western-only report. Deploy only when the new report pipeline below exists and a coupon test order passed.

## Next steps (in order)
1. Gentle English versions of the 51 Cheng Gu verses: DRAFTED 2026-11-22 in `tools/report/drafts/chenggu-v1.json`
   (Chinese verse verified against a second copy, literal meaning for owner, title + gentle customer text). APPROVED by the owner 2026-11-22.
2. Numerology texts (`tools/report/drafts/numerology-v1.json`) APPROVED 2026-11-24. Engine changed: personal year always 1-9, birthday = day 1-31 (+ reduced). Then: meaning library for BaZi, Zi Wei, Vedic (like `tools/report/library.json`; owner approves every text).
   Merge approved `drafts/runes-v2.json` into `library.json` rune entries.
3. Report pipeline. OWNER DECISION 2026-11-24: HYBRID. Code prints the approved draft texts word for word (BaZi, Cheng Gu, Numerology, Vedic, Zi Wei, rune). The AI writer + checker stay only for the Western section, a short cross-system summary (themes 2+ systems share) and the five yearly themes; every AI sentence cites sources.
   DONE 2026-11-24: `tools/report/six_text.py` prints all code parts (numerology, Cheng Gu, rune, BaZi, Vedic, Zi Wei, five-year facts) from the engine reading + approved drafts, with a `src` per block and a say-once pass; refuses unapproved drafts. Tests `tools/report/test_six_text.py` (4 data cases + 40 random births). Linking lines in `drafts/glue-v1.json`: AWAITING OWNER APPROVAL. Still to do: AI prompts for Western + summary + yearly themes, validator rules, worker wiring.
   Was: facts from `engines` `buildReading` (+ rune library), writer/checker prompts (`tools/report/PROMPT.md`),
   `validate.py` rules for the new facts, entertainment disclaimer, five-year window as themes, notes for missing gender/time.
4. New PDF layout in `build_report.py` (rune glyph font NotoSansRunic has ᛊᛋᛜᛝ).
5. Home page: show the paid reading with price (Stripe checks the site shows products, contact, refund policy).
6. Owner: Payhip product + webhook + API key + coupon; Sender template 5 (claim email, draft in `docs/shop/EMAILS.md`);
   Cloudflare secrets PAYHIP_API_KEY, SELLER_*; Cloudflare "Block AI bots" (optional). Then coupon test order (both paths), deploy, Stripe.

## Facts checked (do not redo)
- Owner's Birth Rune Chart: dates match Pagan Pages / Vogue / Maginrose / AskTheRunes tables (only first/last-day rounding differs).
  A Sun-degree version (15° from 7.5° Cancer, Maginrose) would differ for 9.4% of birthdays and is unconfirmed as Pennick's rule:
  owner chose to keep calendar dates. Settle only with Pennick's own book ("Runic Half-Months" appendix).
- Glyphs: 22/24 identical to runedictionary.com; Sowilo/Ingwaz are variant forms (both shown).
- yuan's Western script crashes for polar births (swisseph houses_ex error, uncaught). Ours returns a partial chart.
- Payhip webhook signature = sha256(API key) only (not tied to payload). Payhip allows astrology readings (marketplace has many).
- Polish law (UŚUDE art. 5): name + place of residence + address must be on the site; seller block via /contact.
