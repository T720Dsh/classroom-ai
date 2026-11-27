# Original character expression transforms

Happy and neutral previously shared identical mouth/brow transforms, so successful help reactions could not visually differ from idle. NPC now initializes neutral with a resting flattened mouth, happy uses a wider smile and gentle brow tilt, sad/angry/surprised have distinct bounded transforms, unknown expressions fall back to neutral. Every call fully resets affected transforms. Existing geometry and collision unchanged.

Node51/Python37 pass. Tests execute actual production setExpression method with mesh-transform doubles to verify distinct values, reset and finite outputs. This checks transform semantics, not rendered appearance, rigging or final anime art quality.
