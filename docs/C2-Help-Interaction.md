# Help overlay pointer and focus

Opening help now clears held movement, exits pointer lock and focuses Close. Close/Escape leaves cursor free, clears keys and restores the help opener focus; no implicit game pointer capture. Escape is handled on the overlay itself before the global gameplay blocker.

Node36/Python32 pass. First test failed on an incorrect quote-specific regex; replaced with execution of actual production open/close callbacks. Browser focus and physical pointer acceptance remain pending.

Final keyboard follow-up: help handles Tab/Shift+Tab looping over visible enabled buttons as well as Escape. Initial new test failed because of malformed regex escaping; replaced with executing the real help keydown callback, checking forward/backward wrap, hidden-control skip and Escape. Node46/Python35 pass. No visual or real browser acceptance inferred.
