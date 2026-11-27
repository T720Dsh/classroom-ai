# Re-grab ownership

PhysicsWorld.grab now silently releases an existing held entry before attaching a second entry. This prevents stale grabbed references when mouse down events repeat or target changes; old body becomes dynamic, velocities are zeroed, new body becomes kinematic and zeroed.

Node74/Python54 pass. New test executes production grab/release methods with two body doubles. Browser physical mouse and collision acceptance remain pending.
