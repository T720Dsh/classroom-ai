// Browser-managed download, never a server filesystem path or an overwrite request.
export function downloadRelationshipSave(save, environment = globalThis) {
  if (!save || save.format !== "classroom-relationships" || save.version !== 1) throw new Error("Unknown save format");
  const blob = new environment.Blob([JSON.stringify(save, null, 2)], {type:"application/json"});
  const url = environment.URL.createObjectURL(blob);
  let link;
  try {
    link = environment.document.createElement("a");
    link.href = url;
    link.download = "classroom-week-" + environment.crypto.randomUUID() + ".json";
    environment.document.body.appendChild(link);
    link.click();
  } finally {
    link?.remove();
    // Let the browser consume the blob before releasing it.
    environment.setTimeout(() => environment.URL.revokeObjectURL(url), 1000);
  }
}
