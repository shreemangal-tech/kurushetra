// Logic audit only: a minimal DOM/canvas double does not verify browser rendering.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const inputPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, '..', 'index.html');
const source = fs.readFileSync(inputPath, 'utf8');
const results = [];
function environment(options={}) {
  const elements = [], byId = new Map(), timers = [], windowEvents = {}, documentEvents={};
  const noop = () => {};
  const gradient = { addColorStop: noop };
  const graphics = new Proxy({ createLinearGradient: () => gradient, createRadialGradient: () => gradient, measureText: t => ({width: t.length * 7}) }, {get: (o,k) => k in o ? o[k] : noop});
  function element(tag = 'div', attrs = '') {
    const classes = new Set((attrs.match(/class="([^"]*)"/)?.[1] || '').split(/\s+/).filter(Boolean));
    const e = {tagName:tag.toUpperCase(), dataset:{}, children:[], events:{}, style:{setProperty:noop}, textContent:'', value:'', clientWidth:1280, clientHeight:720,
      classList:{contains:c=>classes.has(c), add:(...c)=>c.forEach(x=>classes.add(x)), remove:(...c)=>c.forEach(x=>classes.delete(x)), toggle(c,on){if(on===undefined)on=!classes.has(c);on?classes.add(c):classes.delete(c);return on;}},
      getContext:()=>graphics, addEventListener(n,f){(this.events[n]??=[]).push(f);}, setAttribute(k,v){this[k]=v;}, appendChild(c){c.parentElement=this;this.children.push(c);},
      querySelectorAll(sel){const all=[];const visit=p=>p.children.forEach(c=>{all.push(c);visit(c);});visit(this);return all.filter(x=>sel.split(',').some(c=>matches(x,c.trim())));}, querySelector(sel){return this.querySelectorAll(sel)[0];}, getClientRects(){let e=this;while(e){if(e.hidden||e.classList.contains('hidden')||e.style.display==='none')return [];e=e.parentElement;}return [{}];},setPointerCapture:noop, releasePointerCapture:noop, focus(){doc.activeElement=this;}, select:noop};
    Object.defineProperty(e,'innerHTML',{get(){return this.html||'';},set(v){this.html=v;this.children=[];}});
    Object.defineProperty(e,'className',{set(v){classes.clear();v.split(/\s+/).forEach(x=>classes.add(x));}});
    for(const m of attrs.matchAll(/data-([\w-]+)="([^"]*)"/g))e.dataset[m[1]]=m[2];
    const id=attrs.match(/\bid="([^"]*)"/)?.[1];if(id){e.id=id;byId.set(id,e);}e.hidden=/\bhidden(?:\s|>|$)/.test(attrs);elements.push(e);return e;
  }
  function matches(e,sel){if(sel.startsWith('.'))return e.classList.contains(sel.slice(1));if(sel==='[tabindex="0"]')return e.id==='battleCanvas';if(sel.startsWith('button'))return e.tagName==='BUTTON'&&(!sel.includes(':disabled')||!e.disabled)&&(!sel.includes('[hidden]')||!e.hidden);return e.tagName.toLowerCase()===sel;}
  const parents=[],voids=new Set(['meta','link','input','br','hr','img','source','area','base','col','embed','param','track','wbr']);
  for(const m of source.slice(source.indexOf('<body>'),source.indexOf('<script>')).matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*)>/gi)){if(m[1]){parents.pop();continue;}const e=element(m[2],m[3]);parents.at(-1)?.appendChild(e);if(!voids.has(m[2])&&!m[0].endsWith('/>'))parents.push(e);}
  const doc = {activeElement:null,addEventListener:(n,f)=>(documentEvents[n]??=[]).push(f),getElementById:id=>byId.get(id),createElement:tag=>element(tag),querySelectorAll:sel=>elements.filter(e=>sel.split(',').some(c=>matches(e,c.trim()))),querySelector:sel=>elements.find(e=>matches(e,sel))};
  let clock=1000;
  const sandbox={document:doc,console,Image:class {},localStorage:{getItem:()=>null,setItem:noop},navigator:{},btoa:s=>Buffer.from(s,'latin1').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('latin1'),performance:{now:()=>clock},setTimeout:(f,ms)=>{timers.push({f,ms});return timers.length;},clearTimeout:noop,requestAnimationFrame:()=>1,cancelAnimationFrame:noop,queueMicrotask,Math:Object.create(Math)};
  let randomState=20261220;
  sandbox.Math.random=()=>((randomState=(Math.imul(randomState,1664525)+1013904223)>>>0)/4294967296);
  sandbox.window=sandbox;sandbox.innerWidth=1280;sandbox.innerHeight=720;sandbox.devicePixelRatio=1;sandbox.addEventListener=(n,f)=>(windowEvents[n]??=[]).push(f);
  Object.assign(sandbox,options.globals||{});
  let js=source.match(/<script>([\s\S]*?)<\/script>/)[1];js=js.replace(/\}\)\(\);\s*$/, 'globalThis.auditEval = code => eval(code);\n})();');
  vm.createContext(sandbox);vm.runInContext(js,sandbox);
  sandbox.auditEval("for (const name of Object.getOwnPropertyNames(SoundEngine.prototype)) if(name !== 'constructor') sfx[name] = () => {}; buildAstraDock(); initAtmosphere();");
  return {run:code=>sandbox.auditEval(code),byId,timers,windowEvents,documentEvents,doc,advanceTime:ms=>clock+=ms};
}
function test(name, fn) {try {results.push({name,status:'COMPLETED',evidence:fn()});}catch(e){results.push({name,status:'ERROR',evidence:e.stack});}}
function probe(name, code) {test(name,()=>environment().run(code));}
module.exports={environment};
if(require.main===module){
probe('Boot and all five modes', `['ai','campaign','pvp','online','matsya'].map(mode=>{setModeUI(mode);startNewMatch();return {mode,state:gameState,warriors:warriors.map(w=>({hero:w.heroId,hp:w.hp,armor:w.armor})),obstacles:obstacles.length};})`);
probe('All heroes initialize', `Object.keys(HEROES).map(id=>{selectedHeroes=[id,id];startNewMatch();return {id,hp:warriors[0].hp,armor:warriors[0].armor,finite:Number.isFinite(warriors[0].y)};})`);
probe('All astras spawn and consume resources', `ASTRAS.map(a=>{gameMode='pvp';startNewMatch();warriors[0].tapas=100;warriors[0].selectedAstra=a.id;fireArrow(warriors[0],-.7,.8);return {id:a.id,cost:a.cost,tapas:warriors[0].tapas,count:projectiles.length,state:gameState};})`);
probe('All astra mid-air triggers', `ASTRAS.map(a=>{gameMode='pvp';startNewMatch();warriors[0].tapas=100;warriors[0].selectedAstra=a.id;fireArrow(warriors[0],-.7,.8);const first=triggerMidAirAstra();return {id:a.id,first,second:triggerMidAirAstra(),count:projectiles.length};})`);
probe('Shield and armor resource behavior', `startNewMatch();const w=warriors[0];const before=w.hp;activateShield(w);applyDamage(w,100,'CHEST -100','#fff');({tapas:w.tapas,hpLost:before-w.hp,armor:w.armor,shield:w.shieldActive})`);
probe('Menu does not stop movement', `startNewMatch();modalStart.classList.remove('hidden');moveInput.right=true;const x=warriors[0].x;update(.1);({menuOpen:!modalStart.classList.contains('hidden'),distanceMoved:warriors[0].x-x})`);
probe('Menu does not stop AI firing', `startNewMatch();activeTurn=1;gameState='ai_thinking';aiTimer=.05;aiShotPlan={angle:-2.5,power:.8};modalStart.classList.remove('hidden');update(.1);({menuOpen:!modalStart.classList.contains('hidden'),state:gameState,shots:projectiles.length})`);
test('Pointer cancellation fires an arrow',()=>{const e=environment();e.run('startNewMatch();drag.active=true;drag.pointerId=7;drag.power=.8;drag.angle=-.7;');e.byId.get('battleCanvas').events.pointercancel[0]({pointerId:7});return e.run('({state:gameState,shots:projectiles.length})');});
test('Second touch replaces the active aim pointer',()=>{const e=environment();e.run('startNewMatch();');for(const pointerId of [1,2])e.byId.get('battleCanvas').events.pointerdown[0]({pointerId,clientX:500,clientY:400});return e.run('({pointerId:drag.pointerId,active:drag.active})');});
probe('Unconnected online practice stalls on guest turn', `gameMode='online';localPlayerIdx=0;rtcConnected=false;startNewMatch();advanceTurn();({state:gameState,activeTurn,canAim:isHumanCanAim(),aiPlan:aiShotPlan})`);
probe('Rematch starts warrior on old crater height', `startNewMatch();craters=[{x:320,radius:100,depth:60}];startNewMatch();({warriorY:warriors[0].y,terrainY:getTerrainY(warriors[0].x),difference:warriors[0].y-getTerrainY(warriors[0].x)})`);
probe('Camera framing on portrait and desktop', `[320,390,650,844,1280,1920].map(width=>{viewW=width;viewH=width<651?844:720;gameMode='ai';startNewMatch();return {width,zoom:cam.zoom,players:warriors.map(w=>(w.x-cam.x)*cam.zoom+viewW*.5)};})`);
probe('New match retains held movement input', `startNewMatch();moveInput.right=true;startNewMatch();({left:moveInput.left,right:moveInput.right})`);
probe('Sudden background gap overspends movement', `startNewMatch();moveInput.right=true;const x=warriors[0].x;update(5);({distance:warriors[0].x-x,initialBudget:175,remaining:warriors[0].moveBudget})`);
probe('Simultaneous defeat awards P1 a win', `gameMode='pvp';startNewMatch();warriors.forEach(w=>w.hp=0);checkGameOver();({seriesScore,title:document.getElementById('victory-title').textContent})`);
test('Old victory timer can cover a new match',()=>{const e=environment();e.run('startNewMatch();warriors[1].hp=0;checkGameOver();startNewMatch();');const timer=e.timers.find(x=>x.ms===1850);timer.f();return e.run("({state:gameState,victoryVisible:!modalVictory.classList.contains('hidden')})");});
probe('Matsya miss retains streak', `gameMode='matsya';startNewMatch();matsya.streak=2;fireArrow(warriors[0],-1.45,.4);projectiles.forEach(p=>p.alive=false);update(.016);update(2);({state:gameState,streak:matsya.streak,arrows:matsya.arrowsLeft})`);
probe('Campaign changes AI rank without updating chosen UI', `gameMode='campaign';campaignStage=3;startNewMatch();setModeUI('ai');({difficulty:aiDifficulty,selectedHero:selectedHeroes[1],activeDifficulty:[...document.querySelectorAll('.diff-btn')].filter(b=>b.classList.contains('active')).map(b=>b.dataset.diff)})`);
test('Keyboard movement lacks focus-loss reset',()=>{const e=environment();return {blurHandlers:(e.windowEvents.blur||[]).length,visibilityHandlers:(e.windowEvents.visibilitychange||[]).length};});
test('Remote movement changes position without charging budget',()=>{const e=environment();e.run("gameMode='online';startNewMatch();setupDataChannel({});");e.run("rtcChannel.onmessage({data:JSON.stringify({type:'move',x:600})});");return e.run('({x:warriors[0].x,budget:warriors[0].moveBudget})');});
test('Remote shot accepted during menu state',()=>{const e=environment();e.run("gameMode='online';startNewMatch();gameState='menu';setupDataChannel({});rtcChannel.onmessage({data:JSON.stringify({type:'shot',angle:-.6,power:.8})});");return e.run('({state:gameState,shots:projectiles.length})');});
probe('Repeated misses retain dead projectile objects', `gameMode='pvp';startNewMatch();for(let i=0;i<15;i++){fireArrow(warriors[activeTurn],-.7,.5);projectiles.forEach(p=>p.alive=false);advanceTurn();}({retained:projectiles.length,alive:projectiles.filter(p=>p.alive).length})`);
probe('Simulation smoke: every astra resolves with finite state', `ASTRAS.map(a=>{gameMode='pvp';startNewMatch();warriors[0].tapas=100;warriors[0].selectedAstra=a.id;fireArrow(warriors[0],-.6,.9);let frames=0;while((gameState==='flying'||gameState==='resolving')&&frames++<1800)update(1/60);return {id:a.id,frames,state:gameState,finite:warriors.every(w=>[w.x,w.y,w.hp,w.tapas].every(Number.isFinite))};})`);
probe('Rendering calls smoke on mocked canvas', `gameMode='ai';startNewMatch();render();gameMode='matsya';startNewMatch();render();overviewMode=true;render();({completed:true,note:'Canvas methods are no-ops; this does not validate pixels.'})`);
probe('Campaign ladder enemy and difficulty setup', `CAMPAIGN_STAGES.map((stage,i)=>{gameMode='campaign';campaignStage=i;startNewMatch();return {stage:i+1,enemy:warriors[1].heroId,difficulty:aiDifficulty,hp:warriors[1].hp};})`);
probe('Head collision differs at low frame rate', `[.045,.009].map(step=>{gameMode='pvp';startNewMatch();obstacles=[];wind=0;const a=ASTRAS[0],w=warriors[1],before=w.hp;projectiles=[{owner:0,astra:a,x:w.x-27,y:w.y-136,vx:1230,vy:0,angle:0,trail:[],alive:true,age:1,phase:0,isMain:true}];gameState='flying';for(let i=0;i<Math.round(.045/step);i++)update(step);return {step,hpLost:before-w.hp,alive:projectiles[0]?.alive};})`);
probe('Projectile positions diverge between frame rates', `[30,60,120].map(fps=>{gameMode='online';startNewMatch();terrainSeed=2;wind=0;obstacles=[];fireArrow(warriors[0],-1.1,1);for(let i=0;i<fps;i++)update(1/fps);return {fps,x:projectiles[0]?.x,y:projectiles[0]?.y};})`);
test('Typing in room code also changes movement and mute controls',()=>{const e=environment();e.run("startNewMatch();modalStart.classList.remove('hidden');");e.windowEvents.keydown[0]({key:'a',target:{tagName:'TEXTAREA'}});return e.run('({leftMovement:moveInput.left})');});
probe('Restart does not clear previous aim classes', `startNewMatch();document.getElementById('game-shell').classList.add('is-aiming');drag.active=true;startNewMatch();({aimingClass:document.getElementById('game-shell').classList.contains('is-aiming')})`);
probe('AI difficulties complete their thinking and shot phases', `['easy','medium','hard'].map(d=>{gameMode='ai';aiDifficulty=d;startNewMatch();advanceTurn();const chosen=warriors[1].selectedAstra;let frames=0;while(activeTurn===1&&gameState!=='gameover'&&frames++<2400)update(1/60);return {difficulty:d,astra:chosen,frames,state:gameState,activeTurn,finite:warriors.every(w=>Number.isFinite(w.hp))};})`);
probe('All damage zones and ground impacts for all astras', `ASTRAS.flatMap(a=>['head','arm','chest','leg','ratha','ground'].map(zone=>{gameMode='pvp';startNewMatch();fireArrow(warriors[0],-.6,.8);const p=projectiles[0];p.astra=a;p.x=zone==='ground'?1000:warriors[1].x;p.y=zone==='ground'?getTerrainY(1000):warriors[1].y-100;handleImpact(p,zone==='ground'?null:warriors[1],zone==='ground'?null:zone);render();return {astra:a.id,zone,finite:warriors.every(w=>[w.hp,w.x,w.y,w.armor].every(Number.isFinite)),state:gameState};}))`);
probe('Canvas branch smoke across weather and viewport sizes', `['clear','monsoon','gale'].flatMap(w=>[[320,844],[390,844],[844,390],[1280,720],[1920,1080]].map(([width,height])=>{viewW=width;viewH=height;gameMode='pvp';startNewMatch();weather=w;overviewMode=true;render();drag.active=true;drag.power=.8;render();drag.active=false;return {weather:w,width,height,completed:true};}))`);
fs.writeFileSync(path.join(__dirname,process.argv[2]?'results-original.json':'results.json'),JSON.stringify({source:path.basename(inputPath),scope:'Logic tests with DOM/canvas doubles; no real browser, network, audio, or screenshot validation.',results},null,2));
for(const r of results)console.log(r.status+' '+r.name+' '+JSON.stringify(r.evidence));
if(results.some(r=>r.status==='ERROR'))process.exitCode=1;

}
