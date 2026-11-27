# Real Chrome keyboard exit smoke

Run node scripts/browser-keyboard-smoke.mjs against disposable local server8091 and isolated Chrome CDP9331 (same local endpoint overrides as dialogue runner). Opens panel using coordinate mouse input, focuses Close, sends actual CDP ShiftTab/Tab and Escape key events. Requires reverse wrapping to last visible enabled button, forward wrap to Close, Esc hiding panel and restoring start-relations-btn focus with pointer free.

Actual run PASS. Temporary server25768/browser36476 stopped. This is actual browser event/default-focus testing, not hardware keyboard, screen-reader or visual acceptance. Runner stages initial help hidden; full cold-start help navigation remains separate. No model calls or rule mutations.
