# Silent physics release

Releasing a prop without throw velocity now explicitly zeros both linear and angular velocity before detaching. This fixes modal/focus-loss release retaining old spin. Explicit throw still uses supplied velocity and existing bounded random spin; repeated empty release remains safe.

Initial new test failed to parse an incorrectly escaped regex; replaced with execution of the actual production release method against body doubles. Node70/Python54 pass. Physical simulation settling, collisions and visual acceptance remain unverified. No assets, user progress or global settings changed.

Follow-up: modal mouseup used a zero throw-vector, still selecting random angular spin. It now calls release without a vector. Grab also clears old angular velocity. Node71/Python54 pass, covering actual grab-method reset and modal mouseup.
