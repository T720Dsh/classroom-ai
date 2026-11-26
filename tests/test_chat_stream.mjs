import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const url = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const sse = url(await readFile(new URL('../frontend/js/sse.js', import.meta.url), 'utf8'));
const source = (await readFile(new URL('../frontend/js/chat-stream.js', import.meta.url), 'utf8')).replace("'./sse.js'", JSON.stringify(sse));
const { chatStream } = await import(url(source));
const body = { npc:'li_ming', session_id:'abc', text:'hi' };
const done = { type:'done', npc:'li_ming', session_id:'abc', reply:'你好' };
function fake(frames) {
  return async () => new Response(frames.map(f => 'data: ' + JSON.stringify(f) + String.fromCharCode(10,10)).join(''), {status:200});
}
test('delta callbacks arrive in order and final cleaned reply is authoritative', async () => {
  const chunks=[];
  const result = await chatStream(body, {fetchImpl:fake([{type:'delta',text:'raw'},done]),onDelta:t=>chunks.push(t)});
  assert.deepEqual(chunks,['raw']); assert.equal(result.reply,'你好');
});
test('requires exactly one terminal completion', async () => {
  for(const frames of [[],[{type:'delta',text:'partial'}],[done,done],[done,{type:'delta',text:'late'}]])
    await assert.rejects(chatStream(body,{fetchImpl:fake(frames)}));
});
test('rejects wrong identities and oversized or malformed data', async () => {
  for(const frame of [{...done,npc:'teacher_wang'},{...done,session_id:'other'},{...done,reply:''},{...done,session_id:'../x'},
      {type:'delta',text:42},{type:'delta',text:'x'.repeat(32769)},{type:'unknown'}])
    await assert.rejects(chatStream(body,{fetchImpl:fake([frame])}));
});
test('provider errors are sanitized and abort signal is forwarded without retry', async () => {
  await assert.rejects(chatStream(body,{fetchImpl:fake([{type:'error',code:'secret'}])}), e=>!e.message.includes('secret'));
  const c=new AbortController(); let count=0;
  await assert.rejects(chatStream(body,{signal:c.signal,fetchImpl:async (_p,options)=>{
    count++; assert.equal(options.signal,c.signal); throw new DOMException('Aborted','AbortError');
  }}),{name:'AbortError'});
  assert.equal(count,1);
});
