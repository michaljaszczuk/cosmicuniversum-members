# Start prompt for the next session (paste this as the first message)

Continue the six-system reading project (the digital product for Payhip: six astrology
systems + birth rune, birthday PDF). Code: /home/dev/cosmic-dev, branch feat/six-systems
(pushed to GitHub, repo cosmicuniversum-members; the code stays in that repo).
Read docs/HANDOFF-six-systems.md first, start at "RESUME HERE", and follow the memory notes.

Where we stopped (2026-11-26):
- No code changes on 2026-11-26. The branch is pushed. git push works from your shell
  (token in ~/.git-credentials). Push only when I ask, and scan for private data first.
- I use the Claude Code desktop app over Tailscale, so "!" commands do not work for me.
- Trial AI run not done yet. The venv /home/dev/trial-venv is ready. I will save a test API key
  in /home/dev/.trial-key (or tell you the key file). Run the trial with the command in the
  handoff, never print the key, then show me the AI text in chat for approval.
- Still waiting for my approval: the theme tags (tools/report/drafts/themes-v1.json) and the
  new "full name at birth" form texts (handoff, RESUME HERE item 3). Show them to me again in plain text.
- After that: the new PDF layout (build_report.build_six).

Rules: all customer text 8th grade max, 8-16 word sentences, plain words, no exclamation
points, no dashes, no rhetorical lists of three (plain structural descriptions are fine).
Explain every special term before its first use (for example Rising sign and lagna).
I approve every customer text. Do not deploy. Never work in /opt/cosmic/repo.
Tests: make a venv with tools/shop/requirements.txt + pytest if needed.
