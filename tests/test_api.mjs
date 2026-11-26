import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../frontend/js/api.js', import.meta.url), 'utf8');
const { postJSON } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

test('successful JSON request preserves body and session response', async () => {
  const calls = [];
  const expected = { session_id: 'abc', reply: '你好' };
  const response = await postJSON('/api/chat', {npc:'li_ming', text:'hi'}, async (...args) => {
    calls.push(args);
    return {ok:true, json:async () => expected};
  });
  assert.deepEqual(response, expected);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], '/api/chat');
  assert.equal(calls[0][1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[0][1].body), {npc:'li_ming', text:'hi'});
});
test('503 is failure, never a reply or automatic retry', async () => {
  let calls = 0, decoded = false;
  await assert.rejects(postJSON('/api/chat', {}, async () => {
    calls++;
    return {ok:false, status:503, json:async () => { decoded=true; return {error:'secret'}; }};
  }), error => error.status === 503 && !error.message.includes('secret'));
  assert.equal(calls, 1);
  assert.equal(decoded, false);
});
test('application errors, null and array responses reject', async () => {
  for (const value of [{error:'private'}, null, [], 'text']) {
    await assert.rejects(postJSON('/api/chat', {}, async () => ({ok:true,json:async () => value})), /Invalid API response/);
  }
});
test('network and malformed JSON failures propagate without retries', async () => {
  let calls = 0;
  await assert.rejects(postJSON('/api/chat', {}, async () => { calls++; throw new Error('offline'); }), /offline/);
  assert.equal(calls, 1);
  await assert.rejects(postJSON('/api/chat', {}, async () => ({ok:true,json:async () => {throw new SyntaxError('invalid JSON');}})), SyntaxError);
});
