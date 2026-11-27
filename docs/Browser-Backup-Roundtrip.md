# Browser download-to-file-input restore

Run node scripts/browser-backup-roundtrip.mjs only with an isolated fresh test browser/server, using the same loopback endpoint overrides as other browser smoke tools. It downloads a real backup into a unique OS-temp folder, intercepts Chrome file chooser for automation, assigns the downloaded path to the actual file input through DOM.setFileInputFiles, then waits for the production onchange/read/API/restore path.

Actual run PASS: new session selected and stored; restored summary day1 energy6 pressure20. Original backup file retained. Temporary server30940/browser15820 stopped. This verifies real File input/change/server/sessionStorage chain; it does not test manual native file chooser interaction, nontrivial progressed-week browser restore or visual art. Server HTTP tests separately cover progressed and terminal saves.
