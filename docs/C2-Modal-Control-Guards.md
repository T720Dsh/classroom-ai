# Modal control guards

Relationship Tab/Shift+Tab loop now excludes hidden and aria-hidden buttons as well as disabled ones, avoiding a hidden new-week target. New-week event handler also checks needsRefresh instead of relying only on disabled UI, so uncertain terminal state cannot silently rotate session before reconciliation.

Node42/Python34 pass. Tests add a hidden enabled control that throws on focus and verify wrapping skips it; direct restart handler refuses uncertain state. Browser focus-ring/visual review remains pending.
