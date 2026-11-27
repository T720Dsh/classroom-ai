# Real Chrome backup download

Runner scripts/browser-backup-smoke.mjs uses existing isolated local Chrome/server, assigns a unique OS-temp download directory for that isolated browser, coordinate-clicks Export, waits up to10s for .json, reads and validates downloaded format/version/rules/day/energy/used. No file is removed or overwritten. Only use with fresh disposable page/session: expected initial day1energy6.

Actual run PASS: unique classroom-week UUID JSON saved under OS temp classroom-backup-nvH89z; format/version1/day1energy6used[] verified. Initial probe only read busy UI too early; final runner waits for real file completion. Browser333? actual owned browser33452/server25384 stopped after test. This proves browser download-to-disk, not manual native save dialog or backup import picker. CDP download policy affects isolated profile only.
