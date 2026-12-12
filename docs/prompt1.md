
Read AGENTS.md §0–§6, docs/IMPLEMENTATION_PLAN.md, docs/PROGRESS.md and the latest
docs/DECISIONS.md entries (D-014 to D-019). T1–T4 and the smart volunteer allocation
(D-019) are done. Next: implement IMPLEMENTATION_PLAN T5 (updatePost + cancelPost UI).
Also let an NGO change an activity's schedule from the allocation gap warning on the
dashboard, re-running allocate() from functions/src/lib/staffing.js inside the same
transaction. Keep the hard headcount cap and FIFO rules from D-019.
Do not use Prompt 2 in docs/claude_ngo_platform_implementation_prompts.md.
The emulators and dev server are running: test with
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npx vitest run --project integration
then run npm run seed. No commits unless I ask.
