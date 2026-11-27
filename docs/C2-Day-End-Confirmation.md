# Confirm skipping unused daily energy

Clicking End Day with remaining energy now asks browser confirmation; Cancel leaves day/state untouched and sends no mutation. Busy, uncertain, unloaded or terminal states are rejected before opening the confirmation. No confirmation API fails closed. Empty-energy progression remains direct.

Node72/Python54 pass on initial change; final guard/fail-closed follow-up is rerun before commit. Browser native dialog appearance and physical mouse acceptance are not claimed.
