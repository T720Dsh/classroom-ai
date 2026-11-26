import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../frontend/js/sse.js', import.meta.url), 'utf8');
const { readSSE } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const enc = new TextEncoder();
function response(chunks, onCancel = () => {}) { return { ok: true, body: new ReadableStream({ start(c) { for (const chunk of chunks) c.enqueue(chunk); c.close(); }, cancel: onCancel }) }; }
test('one-byte chunks preserve UTF8 and CRLF', async () => {
  const bytes = enc.encode(': ping\r\ndata: {"type":"delta","text":"你好"}\r\n\r\ndata:{"type":"done"}\r\n\r\n');
  const frames=[]; await readSSE(response([...bytes].map(b=>new Uint8Array([b]))), f=>frames.push(f));
  assert.deepEqual(frames,[{type:'delta',text:'你好'},{type:'done'}]);
});
test('multiline data and comments', async () => { const frames=[]; await readSSE(response([enc.encode(': ping\n\ndata: {"a":\ndata: 1}\n\n')]), f=>frames.push(f)); assert.deepEqual(frames,[{a:1}]); });
test('truncated invalid JSON rejects', async () => { for (const wire of ['data: {"type":"done"}','data: {"type":"done"}\n','data: not-json\n\n']) { const frames=[]; await assert.rejects(readSSE(response([enc.encode(wire)]),f=>frames.push(f))); assert.equal(frames.length,0); } });
test('oversized malformed and HTTP reject', async () => { await assert.rejects(readSSE(response([enc.encode('data: '+'x'.repeat(65537))]),()=>{}),/too large/); await assert.rejects(readSSE(response([new Uint8Array([0xff])]),()=>{})); await assert.rejects(readSSE({ok:false,status:503},()=>{}),/503/); });
test('callback error cancels and releases reader', async () => { let cancelled=false; const body=new ReadableStream({start(c){c.enqueue(enc.encode('data: {"type":"error"}\n\n'));},cancel(){cancelled=true;}}); await assert.rejects(readSSE({ok:true,body},()=>{throw new Error('provider failed');}),/provider failed/); assert.equal(cancelled,true); assert.equal(body.locked,false); });