# Held-object modal lifetime

Main loop now releases a grabbed physics object before the physics step whenever UI input becomes blocked or pointer lock is lost, even if browser focus loss dropped the mouseup event. Release is non-throwing (zero velocity), so opening relationships/help/dialogue cannot keep a chair following the camera or accidentally throw an event. Active right-click/left-click hold remains attached while pointer/input ownership is valid.

Node68/Python54 pass. New production event-fragment tests cover modal/lost-pointer release without mouseup and active hold preservation. Browser physics/visual acceptance remains pending.
