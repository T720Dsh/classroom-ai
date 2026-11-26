import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../frontend/js/chat-request.js', import.meta.url), 'utf8');
const { ChatRequest } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const deferred = () => { let resolve, reject; const promise=new Promise((a,b)=>{resolve=a;reject=b;}); return {promise,resolve,reject}; };
test('superseded provider cannot mutate UI or commit late completion', async () => {
  const calls=[];
  const request=new ChatRequest((body, options)=>{const d=deferred();calls.push({body,options,...d});return d.promise;});
  const events=[];
  const first=request.submit({npc:'first'},{onDelta:t=>events.push(t),onDone:()=>events.push('old done'),onError:()=>events.push('old error')});
  const second=request.submit({npc:'second'},{onDelta:t=>events.push(t),onDone:r=>events.push(r.reply)});
  assert.equal(calls[0].options.signal.aborted,true);
  calls[0].options.onDelta('stale'); calls[0].resolve({reply:'old'});
  calls[1].options.onDelta('fresh'); calls[1].resolve({reply:'new'});
  assert.equal(await first,null); assert.deepEqual(await second,{reply:'new'});
  assert.deepEqual(events,['fresh','new']); assert.equal(request.controller,null);
});
test('close cancellation ignores late errors and aborts exactly active controller', async () => {
  const d=deferred(); let options;
  const request=new ChatRequest((_body,o)=>{options=o;return d.promise;});
  const errors=[];
  const pending=request.submit({}, {onError:e=>errors.push(e)});
  request.cancel(); request.cancel();
  assert.equal(options.signal.aborted,true);
  d.reject(new Error('late'));
  assert.equal(await pending,null); assert.deepEqual(errors,[]);
});
test('failure is reported once and next request can succeed', async () => {
  let count=0;
  const request=new ChatRequest(async ()=>{if(count++===0)throw new Error('offline');return {reply:'ok'};});
  const errors=[];
  assert.equal(await request.submit({}, {onError:e=>errors.push(e.message)}),null);
  assert.equal(request.controller,null);
  assert.deepEqual(await request.submit({}),{reply:'ok'});
  assert.deepEqual(errors,['offline']); assert.equal(count,2);
});
