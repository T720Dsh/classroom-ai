# Short viewport menu accessibility

Start/help cards now have viewport-relative maximum height with vh fallback/dvh support, internal vertical scroll and overscroll containment; help overlay has16px padding. This keeps long help content/close controls reachable in short windows without scrolling the game body. Long text can wrap. Existing relationship card scroll unaffected.

Python52/Node65 pass. CSS contract test checks fallback/max-height/scroll rules only; no browser layout measurement or screenshot acceptance is claimed.
