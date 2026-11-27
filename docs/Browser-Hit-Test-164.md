# Real Chrome coordinate hit test and overlay fix

CDP Input.dispatchMouseEvent (press/release) and elementFromPoint used, not element.click. Initial1280x720 test: Start relationship entry hit succeeded but relationship Close was covered (visible=true,hit=false). Cause: Start z-index200 while relationships100; previous DOM-click smoke bypassed hit-testing and missed this. Theme now sets relationships210 so mouse-first panel actually appears above Start.

After cache-bypassing reload,1280x720,800x450,390x640 all passed entry/Close coordinate hit and resulting panel hidden/pointer free. This is real browser input hit-test, still not human feel or visual screenshot review. Python54/Node77 regression pass. Temporary server11980/browser30584 stopped; isolated profile only.
