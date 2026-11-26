import { readSSE } from './sse.js';

// Transport only; UI integration must supply lifecycle cancellation and stale-request checks.
export async function chatStream(body, { onDelta = () => {}, signal, fetchImpl = globalThis.fetch } = {}) {
  const response = await fetchImpl('/api/chat/stream', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal,
  });
  let terminal = null;
  let total = 0;
  await readSSE(response, frame => {
    if (!frame || typeof frame !== 'object' || terminal) throw new Error('Invalid chat stream');
    if (frame.type === 'delta') {
      if (typeof frame.text !== 'string') throw new Error('Invalid chat delta');
      total += frame.text.length;
      if (total > 32768) throw new Error('Chat reply too large');
      onDelta(frame.text);
    } else if (frame.type === 'done') {
      if (frame.npc !== body.npc || typeof frame.session_id !== 'string' ||
          !/^[A-Za-z0-9_-]{1,64}$/.test(frame.session_id) ||
          (body.session_id && frame.session_id !== body.session_id) ||
          typeof frame.reply !== 'string' || !frame.reply.trim() || frame.reply.length > 32768) {
        throw new Error('Invalid chat completion');
      }
      terminal = frame;
    } else if (frame.type === 'error') {
      throw new Error('Chat service unavailable');
    } else throw new Error('Unknown chat event');
  });
  if (!terminal) throw new Error('Missing chat completion');
  return terminal;
}
