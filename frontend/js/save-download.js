// Browser-managed export/import helpers. Server remains authoritative and requires a fresh destination session.
export function downloadRelationshipSave(save, environment = globalThis) {
  if (!save || save.format !== "classroom-relationships" || save.version !== 1) throw new Error("Unknown save format");
  const blob = new environment.Blob([JSON.stringify(save, null, 2)], {type:"application/json"});
  const url = environment.URL.createObjectURL(blob);
  let link;
  try { link=environment.document.createElement("a"); link.href=url; link.download="classroom-week-"+environment.crypto.randomUUID()+".json"; environment.document.body.appendChild(link); link.click(); }
  finally { link?.remove(); environment.setTimeout(()=>environment.URL.revokeObjectURL(url),1000); }
}
export async function readRelationshipSave(file) {
  if (!file || file.size > 2 * 1024 * 1024) throw new Error("Backup too large");
  const save = JSON.parse(await file.text());
  if (!save || save.format !== "classroom-relationships" || save.version !== 1 || save.rules_version !== 1) throw new Error("Unsupported backup");
  return save;
}
