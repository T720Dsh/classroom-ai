# Panel response boundary validation

Before replacing the displayed state, relationship panel validates integer day1..7, energy0..6, stress0..100, known ending and bounded integer relationship values. Malformed responses preserve previous valid state, clear busy, and require read-only refresh rather than enabling more mutations. This is a client robustness check, not authentication or a full save schema.

Node45/Python34 pass. New parameterized-style DOM test checks invalid day/energy/NaN/ending/array relationship/value and retained output. No server/file changes.
