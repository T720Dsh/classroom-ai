# Rule action to NPC reaction

Successful relationship actions now return a rule-owned reaction (NPC, short line and expression). Panel shows the line and notifies the main NPC view to apply expression/bubble. No LLM decides the reaction or numeric transition; failed actions do not return success reactions. Current help/talk expressions use existing character presentation, not new models.

Node37/Python32 pass. API checks correct help target/expression and panel test checks visible line plus reaction notification. Real in-world visibility, expression duration, modal layering and artwork remain unreviewed. Panel requests now carry a view generation: closing/new-week invalidates late presentation reactions while retaining the server-committed state, so return-to-start cannot produce an old-week bubble after the panel is gone. Node40/Python32 pass.
