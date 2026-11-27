// Requires an already-running isolated test browser and game server; does not launch/kill processes.
const debugURL = process.env.CLASSROOM_CDP_URL || 'http://127.0.0.1:9331';
const gameURL = process.env.CLASSROOM_GAME_URL || 'http://127.0.0.1:8091/';
if (!['localhost','127.0.0.1'].includes(new URL(debugURL).hostname) || !['localhost','127.0.0.1'].includes(new URL(gameURL).hostname)) throw Error('Local test endpoints only');
const pages=await(await fetch(new URL('/json',debugURL),{signal:AbortSignal.timeout(5000)})).json();
const page=pages.find(p=>p.type==='page'&&p.url.startsWith(gameURL));if(!page)throw Error('Open gameURL in an isolated test Chrome first');const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);pending.get(m.id)?.(m);pending.delete(m.id)};
async function send(method,params={}){const key=++id;const r=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('timeout')),15000);pending.set(key,m=>{clearTimeout(timer);resolve(m)});ws.send(JSON.stringify({id:key,method,params}))});if(r.error||r.result?.exceptionDetails)throw Error(JSON.stringify(r));return r.result}
async function evaluate(fn){return(await send('Runtime.evaluate',{expression:'('+fn.toString()+')()',awaitPromise:true,returnByValue:true})).result.value}
async function point(selector){return(await send('Runtime.evaluate',{expression:'(()=>{const el=document.querySelector('+JSON.stringify(selector)+');el.scrollIntoView({block:"center"});const r=el.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,visible:y>=0&&y<innerHeight&&x>=0&&x<innerWidth,hit:el.contains(document.elementFromPoint(x,y))};})()',returnByValue:true})).result.value}
async function click(selector){const p=await point(selector);if(!p.visible||!p.hit)throw Error(selector+' blocked '+JSON.stringify(p));await send('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});return p}
async function key(key,code,modifiers=0){await send('Input.dispatchKeyEvent',{type:'keyDown',key,code,modifiers});await send('Input.dispatchKeyEvent',{type:'keyUp',key,code,modifiers})}
try{
await evaluate(async()=>{const end=Date.now()+12000;while(!window.__npcs){if(Date.now()>end)throw Error('init timeout');await new Promise(r=>setTimeout(r,80))}document.getElementById('help-overlay').classList.add('hidden')});
await click('#start-relations-btn');
await evaluate(async()=>{const end=Date.now()+6000;while(document.querySelector('[data-day]').disabled){if(Date.now()>end)throw Error('busy');await new Promise(r=>setTimeout(r,40))}});
await evaluate(()=>document.querySelector('[data-close]').focus());
await key('Tab','Tab',8);
const reverse=await evaluate(()=>({inside:document.getElementById('relationships-panel').contains(document.activeElement),last:document.activeElement=== [...document.querySelectorAll('#relationships-panel button')].filter(b=>!b.disabled&&!b.hidden).at(-1)}));
if(!reverse.inside||!reverse.last)throw Error('ShiftTab escaped '+JSON.stringify(reverse));
await key('Tab','Tab');
const forward=await evaluate(()=>document.activeElement===document.querySelector('[data-close]'));if(!forward)throw Error('Tab failed to wrap');
await key('Escape','Escape');
const exit=await evaluate(()=>({hidden:document.getElementById('relationships-panel').classList.contains('hidden'),focus:document.activeElement.id,pointerFree:!document.pointerLockElement}));
if(!exit.hidden||exit.focus!=='start-relations-btn'||!exit.pointerFree)throw Error('Escape exit failed '+JSON.stringify(exit));
console.log(JSON.stringify({result:'PASS',reverse,forward,exit}));
}finally{ws.close()}
