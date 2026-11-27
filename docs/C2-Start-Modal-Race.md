# Start button and delayed help race

Start now closes dialogue/relationships/help, clears movement and only then requests pointer lock. The delayed initial-help timer checks that Start is still visible and no other modal is active before showing help; it no longer pops a help overlay after gameplay has begun. When initial help is shown, cursor is released and Close focused.

Node44/Python34 pass. Tests execute production Start callback and delayed help body, verifying overlay/keys cleared before lock and no delayed help after Start. Browser visual/pointer acceptance remains pending.
