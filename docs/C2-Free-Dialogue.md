# Mouse free-dialogue route

Each core relationship card now exposes a Free Dialogue button. It closes the panel and calls the existing dialogue start path for the selected NPC, with player movement/UI modal cleanup preserved. Free dialogue uses chat only and does not alter relationship, energy, day, stress or ending; rule actions remain explicit Help/Talk/Disrupt controls. Invalid targets and busy panels are ignored.

Node57/Python39 tests pass. Panel test verifies valid/invalid/busy routes and no relationship API request; this is DOM/lifecycle coverage, not browser visual or real model tone acceptance.
