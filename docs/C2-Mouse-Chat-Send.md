# Mouse chat submission and Chinese IME

Dialogue input now has a visible44px-minimum Send button, accessible label and2000-character maximum matching backend input. Mouse and Enter share the existing READY submission guard; clicks while generating do not submit twice. Composing Enter (isComposing or legacy229) no longer submits incomplete Chinese text. Theme styles input/send as a responsive row with explicit hidden-state preservation.

Node54/Python39 pass. Production event test covers IME composition, mouse send, duplicate click while generating and normal Enter. Browser visual width, real IME and physical mouse acceptance remain pending.
