# First help overlay actual hit-testing

Real Chrome coordinate hit-test at1280x720,800x450,390x640 showed visible help-close covered by Start in all3sizes. Start z200/help100 caused the problem; DOM focus/click tests did not detect it. Theme help z-index raised220 (above Start200 and relationship210; opening panels already hides competing overlays). After no-cache reload, close center hits passed and Input.dispatchMouseEvent closed help at all3sizes, including short-window internal scrolling.

Python54/Node77 pass. Temporary server33940/browser36208 stopped. This verifies actual hit-testing not screenshot aesthetics, human comfort or native pointer lock.
