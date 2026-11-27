# Modal switching

Opening relationships closes any active dialogue and hides help before taking cursor/focus. Opening help closes dialogue and relationships, invalidating pending panel presentation and restoring a single intended overlay. Start screen remains an explicit landing layer and is not dismissed by these actions.

Node42/Python34 pass. Help callback test now executes with active dialogue/panel mocks and verifies both close calls, cursor release and focus placement. This does not replace physical browser overlay/visual review.
