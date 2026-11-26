// Bounded SSE JSON reader. Reject truncated success; caller decides terminal protocol.
export async function readSSE(response, onFrame) {
  if (!response.ok) throw new Error('HTTP ' + response.status);
  if (!response.body) throw new Error('SSE body unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const maxFrame = 65536;
  let buffer = '';
  let data = [];
  let frameSize = 0;
  let completed = false;
  const dispatch = () => {
    if (data.length) onFrame(JSON.parse(data.join(String.fromCharCode(10))));
    data = [];
    frameSize = 0;
  };
  const line = (text) => {
    if (text.endsWith(String.fromCharCode(13))) text = text.slice(0, -1);
    if (!text) { dispatch(); return; }
    frameSize += text.length;
    if (frameSize > maxFrame) throw new Error('SSE frame too large');
    if (text.startsWith('data:')) {
      let value = text.slice(5);
      if (value.startsWith(' ')) value = value.slice(1);
      data.push(value);
    }
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      let newline;
      while ((newline = buffer.indexOf(String.fromCharCode(10))) !== -1) {
        line(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
      }
      if (buffer.length + frameSize > maxFrame) throw new Error('SSE frame too large');
      if (done) {
        // SSE events are dispatched only after their blank-line terminator.
        if (buffer || data.length) throw new Error('Truncated SSE frame');
        completed = true;
        break;
      }
    }
  } finally {
    if (!completed) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
