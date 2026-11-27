# Actual browser corrupt backup rejection

Run node scripts/browser-invalid-backup-smoke.mjs against disposable local Chrome/server. Creates a new unique OS-temp file with malformed JSON (exclusive write), assigns it to production file input after coordinate import click, waits for rejection message. Requires same session ID/summary and Day enabled afterwards.

Actual Chrome run PASS: sessionPreserved/statePreserved/controlsEnabled alltrue. Temporary server35624/browser5580 stopped; generated test file retained. No model calls/rule actions. CDP file selection bypasses native picker UI; this is real File/change/error cleanup, not manual file-dialog or visual acceptance.
