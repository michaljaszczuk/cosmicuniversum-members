# Start prompt for the next session (paste this as the first message)

Continue the six-system reading project (the digital product for Payhip).
Code: /home/dev/cosmic-dev, branch feat/six-systems. Read docs/HANDOFF-six-systems.md first,
start at "RESUME HERE", and follow the memory notes for this project.

Where we stopped (2026-11-24):
- All six systems' texts are approved. tools/report/six_text.py prints them; tests pass.
- The linking lines in tools/report/drafts/glue-v1.json are still a DRAFT. Show them to me
  in chat, in plain text, for approval. Then mark the file APPROVED.
- After that, start the AI part: writer and checker prompts in tools/report/PROMPT.md for the
  Western section, the short cross-system summary, and the five yearly themes; validator rules
  in tools/report/validate.py so every AI sentence cites its sources; then wire
  tools/shop/worker.py to run engines -> six_text.py -> AI.

Rules: all customer text 8th grade max, 8-16 word sentences, plain words, no exclamation
points, no dashes, no lists of three. Explain every special term before its first use
(for example Rising sign and lagna). I approve every customer text. Do not deploy.
Never work in /opt/cosmic/repo. Tests: the pytest venv may be gone, so make a new one
with tools/shop/requirements.txt + pytest.
