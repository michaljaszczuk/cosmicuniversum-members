# Start prompt for the next session (paste this as the first message)

Continue the six-system reading project (the digital product for Payhip: six astrology
systems + birth rune, birthday PDF). Code: /home/dev/cosmic-dev, branch feat/six-systems
(pushed to GitHub, repo cosmicuniversum-members). Read docs/HANDOFF-six-systems.md first,
start at "RESUME HERE", and follow the memory notes.

Where we stopped (2026-12-09):
- Runes are now drawn as strokes (rune_draw.py), with a "shapes of your rune" panel
  (oldest runes / Viking Age / early England) under the big rune. Sowilo shows both zigzags.
- I am reviewing /home/dev/trial-run/trial-reading-v2.pdf, rune-shapes-all-24.pdf and
  rune-texts-for-approval.md. I will give my feedback and approvals first.
- Still open: my answer on a neutral note about hate-group misuse of Othala and double
  Sowilo; approval of theme tags, full-name form texts and layout labels (show them to me
  again in plain text when I ask).
- A new trial AI run needs a fresh API key from me (the old key file was deleted).
- I use the Claude Code desktop app over Tailscale, so "!" commands do not work for me.
  Send files with SendUserFile.

Rules: all customer text 8th grade max, 8-16 word sentences, plain words, no exclamation
points, no dashes, no rhetorical lists of three. Explain every special term before its
first use. Rune facts only from /home/dev/rune-research (section 0 guardrails).
I approve every customer text. Push only when I ask, scan for private data first.
Do not deploy. Never work in /opt/cosmic/repo.
Tests: /home/dev/trial-venv/bin/python -m pytest tools/report tools/shop -q
