# Start prompt for the next session (paste this as the first message)

Continue the six-system reading project (the digital product for Payhip).
Code: /home/dev/cosmic-dev, branch feat/six-systems. Read docs/HANDOFF-six-systems.md first,
start at "RESUME HERE", and follow the memory notes for this project.

Where we stopped (2026-11-25):
- Glue lines APPROVED. The AI part is built and committed: PROMPT.md V4 (Western trimmed core +
  Prompt 3/4 for the cross-system summary and the five yearly themes), themes.py, six_ai.py
  (sources + validator), pipeline.run_six_ai, worker REPORT_KIND=six. Not yet run on a real model.
- I ran (or will run) the trial in my own terminal:
  /home/dev/trial-venv/bin/python tools/shop/trial_run.py /home/dev/trial-run --draft
  Read /home/dev/trial-run/trial.txt and trial-trace.txt, check them against the rules, and show
  me the AI text in chat for approval. If the files are missing, give me the command again.
- Still waiting for my approval: the theme tags (tools/report/drafts/themes-v1.json) and the
  new "full name at birth" form texts (listed in the handoff, RESUME HERE item 3).
  Show them to me again in plain text.
- After that: the new PDF layout (build_report.build_six).

Rules: all customer text 8th grade max, 8-16 word sentences, plain words, no exclamation
points, no dashes, no rhetorical lists of three (plain structural descriptions are fine).
Explain every special term before its first use (for example Rising sign and lagna).
I approve every customer text. Do not deploy. Never work in /opt/cosmic/repo.
Tests: the pytest venv may be gone, so make a new one with tools/shop/requirements.txt + pytest.
