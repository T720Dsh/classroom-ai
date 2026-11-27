const KEY = "classroom.relationship.session.v1";
const valid = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);

// Storage can be disabled by browser policy. Stay usable without claiming refresh recovery.
export function newWeekSession(storage, createId) {
  const id = createId();
  if (!valid(id)) throw new Error("Invalid generated session ID");
  try { storage?.setItem(KEY, id); } catch {}
  return id;
}

export function restoreSession(storage, createId) {
  let previous;
  try { previous = storage?.getItem(KEY); } catch {}
  if (valid(previous)) return { id: previous, retained: true };
  const id = createId();
  if (!valid(id)) throw new Error("Invalid generated session ID");
  try {
    storage?.setItem(KEY, id);
    return { id, retained: storage?.getItem(KEY) === id };
  } catch { return { id, retained: false }; }
}
