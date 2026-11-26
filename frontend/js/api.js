// Shared JSON transport. Never treat an HTTP/application error as a reply.
export async function postJSON(path, body, fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    // Do not expose raw provider/proxy error bodies to the game UI.
    const error = new Error('Request failed');
    error.status = response.status;
    throw error;
  }
  const result = await response.json();
  if (!result || typeof result !== 'object' || Array.isArray(result) || result.error) {
    throw new Error('Invalid API response');
  }
  return result;
}
