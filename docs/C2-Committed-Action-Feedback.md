# Committed action versus presentation failure

Relationship request previously caught exceptions from the NPC reaction callback together with network/rule errors. If rendering failed after a committed action, the UI misleadingly said operation incomplete. Presentation errors are now isolated: keep authoritative returned state and show action completed/feedback unavailable/do not repeat. No automatic retry or second request is issued.

Node39/Python32 pass. New test throws from NPC view callback and verifies energy/relationship state retained, one API request, busy cleared and no false operation-incomplete message. Browser artwork/visual acceptance remains pending.
