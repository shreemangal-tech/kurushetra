const {environment}=require('./game-audit.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const results=[];
const plain=x=>JSON.parse(JSON.stringify(x));
function test(name,fn){try{fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:e.stack});}}
function key(e,k,target={tagName:'CANVAS'},extras={}){let prevented=false;e.windowEvents.keydown[0]({key:k,target,preventDefault(){prevented=true;},...extras});return prevented;}
function start(code=''){const e=environment();e.run('startNewMatch();'+code);return e;}
test('G01 Menu pauses movement, flight, AI and the shot clock',()=>{
  const e=start("gameMode='pvp';moveInput.right=true;openPauseMenu();");
  e.run("globalThis.xBeforePause=warriors[0].x;globalThis.timerBeforePause=turnTimer;update(.1);");
  assert.equal(e.run('warriors[0].x===xBeforePause&&turnTimer===timerBeforePause'),true);
  e.run("resumeMatch();activeTurn=1;gameState='ai_thinking';aiTimer=.01;aiShotPlan={angle:-2.5,power:.8};openPauseMenu();update(.1);");
  assert.equal(e.run("gameState==='ai_thinking'&&projectiles.length===0"),true);
  e.run("resumeMatch();gameState='aiming';activeTurn=0;fireArrow(warriors[0],-.7,.8);globalThis.flightX=projectiles[0].x;openPauseMenu();update(.1);");
  assert.equal(e.run('projectiles[0].x===flightX'),true);
});
test('G01 Resume discards next-battle settings and restores the live match',()=>{
  const e=start("gameMode='pvp';openPauseMenu();setModeUI('matsya');selectedHeroes[0]='karna';resumeMatch();");
  assert.equal(e.run("gameMode==='pvp'&&selectedHeroes[0]==='arjuna'&&!paused&&modalStart.classList.contains('hidden')"),true);
});
test('G02 Offline online-practice uses AI and returns the turn',()=>{
  const e=environment();e.run("gameMode='online';localPlayerIdx=1;rtcConnected=false;startNewMatch();advanceTurn();");
  assert.equal(e.run("gameMode==='ai'&&localPlayerIdx===0&&gameState==='ai_thinking'"),true);
  e.run("for(let n=0;n<1000&&activeTurn===1;n++)update(1/60);");assert.equal(e.run('activeTurn'),0);
});
test('G03 Swept collisions register the same headshot at different frame rates',()=>{
  const outcome=dt=>{const e=start("gameMode='pvp';obstacles=[];wind=0;const enemy=warriors[1];projectiles=[{owner:0,astra:ASTRAS[0],x:enemy.x-27,y:enemy.y-136,vx:1230,vy:0,angle:0,trail:[],alive:true,age:1,isMain:true}];gameState='flying';");e.run(`for(let n=0;n<${Math.round(.05/dt)};n++)update(${dt});`);return e.run('warriors[1].hp');};
  assert.equal(outcome(.05),outcome(.01));assert.ok(outcome(.05)<200);
});
test('G03 Segment collision covers narrow shields and boxes',()=>{
  const e=environment();assert.equal(e.run("hitsObstacle(0,0,100,0,{type:'shield',x:50,y:0,w:20,h:74})"),true);
  assert.equal(e.run('segmentBox(0,0,100,0,45,-4,55,4)'),true);assert.equal(e.run('segmentBox(0,10,100,10,45,-4,55,4)'),false);
});
test('G04 Fixed-step flight matches at 30, 60 and 120 FPS',()=>{
  const states=[30,60,120].map(fps=>{const e=start("wind=0;obstacles=[];fireArrow(warriors[0],-1.1,1);");e.run(`for(let i=0;i<${fps};i++)update(1/${fps});`);return plain(e.run('({x:projectiles[0].x,y:projectiles[0].y})'));});
  assert.deepEqual(states[0],states[1]);assert.deepEqual(states[1],states[2]);
});
test('G06 Pointer cancellation consumes neither arrow nor resource',()=>{
  const e=start('drag.active=true;drag.pointerId=7;drag.power=.8;');e.byId.get('battleCanvas').events.pointercancel[0]({pointerId:7});
  assert.equal(e.run("projectiles.length===0&&warriors[0].tapas===35&&!drag.active&&gameState==='aiming'"),true);
});
test('G07 Secondary touch cannot replace the active pointer',()=>{
  const e=start();for(const pointerId of [1,2])e.byId.get('battleCanvas').events.pointerdown[0]({pointerId,clientX:500,clientY:400});assert.equal(e.run('drag.pointerId'),1);
});
test('G08 Restart, focus loss and hidden documents clear input',()=>{
  const e=start('moveInput.right=true;startNewMatch();');assert.equal(e.run('moveInput.right'),false);
  e.run('moveInput.left=true;');e.windowEvents.blur[0]();assert.equal(e.run('paused&&!moveInput.left'),true);
  e.run('resumeMatch();moveInput.right=true;');e.doc.hidden=true;e.documentEvents.visibilitychange[0]();assert.equal(e.run('paused&&!moveInput.right'),true);
});
test('G09 Movement cannot overspend a tiny remaining budget',()=>{
  const e=start('warriors[0].moveBudget=2;moveInput.right=true;update(5);');assert.ok(e.run('warriors[0].x-320')<=2.000001);assert.equal(e.run('warriors[0].moveBudget'),0);
});
test('G10 Rematches derive spawn heights from cleared terrain',()=>{const e=start('craters=[{x:320,radius:100,depth:60}];startNewMatch();');assert.equal(e.run('warriors[0].y-getTerrainY(320)'),0);});
test('G11 Previous victory callback cannot cover a new match',()=>{
  const e=start('warriors[1].hp=0;checkGameOver();');const timer=e.timers.find(t=>t.ms===1850);assert.ok(timer);e.run('startNewMatch();');timer.f();assert.equal(e.run("modalVictory.classList.contains('hidden')"),true);
});
test('G12 Double defeat produces a draw and preserves the series score',()=>{
  const e=start("gameMode='pvp';warriors.forEach(w=>w.hp=0);checkGameOver();");assert.deepEqual(plain(e.run('seriesScore')),[0,0]);assert.equal(e.byId.get('victory-title').textContent,'HONOR IN THE DRAW');
});
test('G12 Draw does not advance the campaign',()=>{
  const e=start("gameMode='campaign';campaignStage=2;warriors.forEach(w=>w.hp=0);checkGameOver();");e.byId.get('btn-rematch').events.click[0]();assert.equal(e.run('campaignStage'),2);
});
test('G13 Campaign preserves custom hero and difficulty selections',()=>{
  const e=environment();e.run("selectedHeroes=['bhishma','arjuna'];aiDifficulty='easy';gameMode='campaign';campaignStage=3;startNewMatch();");assert.equal(e.run("warriors[1].heroId==='karna'&&effectiveDifficulty()==='hard'"),true);
  e.run("setModeUI('ai');startNewMatch();");assert.equal(e.run("selectedHeroes[1]==='arjuna'&&aiDifficulty==='easy'&&warriors[1].heroId==='arjuna'"),true);
});
test('G14 A missed Matsya shot resets the combo after resolution',()=>{
  const e=environment();e.run("gameMode='matsya';startNewMatch();matsya.streak=2;fireArrow(warriors[0],-1.4,.3);projectiles.forEach(p=>p.alive=false);for(let n=0;n<200;n++)update(1/60);");assert.equal(e.run('matsya.streak'),0);assert.equal(e.run('matsya.arrowsLeft'),9);
});
test('G16 Dead projectiles are removed after flights',()=>{const e=start('fireArrow(warriors[0],-.7,.4);projectiles.forEach(p=>p.alive=false);update(.02);');assert.equal(e.run('projectiles.length'),0);});
test('G17 Textarea typing never activates movement',()=>{const e=start();key(e,'a',{tagName:'TEXTAREA'});assert.equal(e.run('moveInput.left'),false);});
test('V01 Full arena fits warriors and chariots at 320–1920 px',()=>{
  const e=environment();for(const width of [320,390,650,844,1280,1920]){e.run(`viewW=${width};viewH=${width<651?844:720};startNewMatch();`);assert.equal(e.run('warriors.every(w=>(w.x-cam.x-190)*cam.zoom+viewW*.5>=0&&(w.x-cam.x+190)*cam.zoom+viewW*.5<=viewW)'),true);}
});
test('V02 Live projectile uses the same integrator as prediction',()=>{
  const e=start("wind=10;obstacles=[];fireArrow(warriors[0],-1.1,1);globalThis.predicted={...projectiles[0]};const target={x:warriors[1].x,y:warriors[1].y-96};for(let n=0;n<60;n++)advanceProjectile(predicted,FIXED_STEP,wind,target);for(let n=0;n<30;n++)update(1/60);");assert.ok(e.run('Math.abs(predicted.x-projectiles[0].x)+Math.abs(predicted.y-projectiles[0].y)')<1e-8);
});
test('V03 Previous shot stores its astra, wind and launch origin',()=>{const e=start("warriors[0].tapas=100;warriors[0].selectedAstra='agni';wind=25;fireArrow(warriors[0],-.7,.8);");assert.equal(e.run("warriors[0].lastShot.astraId==='agni'&&warriors[0].lastShot.wind===25&&Number.isFinite(warriors[0].lastShot.origin.x)"),true);});
test('V02 All six preview models match their main projectile including Nagastra',()=>{
  const e=environment();assert.equal(e.run("ASTRAS.every(a=>{gameMode='pvp';startNewMatch();obstacles=[];wind=10;warriors[0].tapas=100;warriors[0].selectedAstra=a.id;fireArrow(warriors[0],-1.1,.9);const actual=projectiles.find(p=>p.isMain);const origin=getBowOrigin(warriors[0]),speed=.9*MAX_LAUNCH_SPEED*a.speedMult;const model={x:origin.x,y:origin.y,vx:Math.cos(-1.1)*speed,vy:Math.sin(-1.1)*speed,astra:a,age:0};const target={x:warriors[1].x,y:warriors[1].y-96};for(let i=0;i<30;i++)advanceProjectile(model,FIXED_STEP,wind,target);for(let i=0;i<15;i++)update(1/60);return Math.abs(model.x-actual.x)+Math.abs(model.y-actual.y)<1e-8;})"),true);
});
test('V04 Damage popup displays final shielded and armored HP damage',()=>{const e=start("activateShield(warriors[0]);applyDamage(warriors[0],100,'CHEST -100','#fff');");assert.equal(e.run('floatingTexts.at(-1).text'),'CHEST -19');});
test('V06 Calm mode suppresses canvas flashes, shake and lightning',()=>{
  const e=start("reducedEffects=true;cam.shake=30;impactFlash=.9;spawnLightningBolt(0,0,100,100);render();");assert.equal(e.run('cam.shake===0&&impactFlash===0&&lightnings.length===0'),true);
});
test('V07 Keyboard can adjust angle, power and launch a shot',()=>{
  const e=start();key(e,'ArrowUp');const power=e.run('drag.power');key(e,']');assert.ok(e.run('drag.power')>power);key(e,'Enter');assert.equal(e.run("projectiles.length===1&&gameState==='flying'"),true);
});
test('V07 Escape cancels keyboard aiming without firing',()=>{const e=start();key(e,'ArrowUp');key(e,'Escape');assert.equal(e.run('!keyboardAim&&projectiles.length===0'),true);});
test('V08 Pause makes the background inert and Resume restores it',()=>{const e=start('openPauseMenu();');assert.equal(e.byId.get('hud-top').inert,true);e.run('resumeMatch();');assert.equal(e.byId.get('hud-top').inert,false);});
test('V08 Dialog tab sequence wraps instead of entering the HUD',()=>{
  const e=start('openPauseMenu();');e.byId.get('btn-effects').focus();assert.equal(key(e,'Tab'),true);assert.equal(e.doc.activeElement.id,'mode-ai');
});
test('V10 Camera icon has an accessible action label',()=>{const e=start('overviewMode=true;updateHUD();');assert.equal(e.byId.get('btn-cam')['aria-label'],'View full field (F)');assert.match(e.byId.get('btn-cam').innerHTML,/<svg/);});
test('Battle HUD actions use icons with accessible labels',()=>{const e=start('updateHUD();');for(const id of ['btn-cam','btn-sound','btn-menu']){assert.match(e.byId.get(id).innerHTML,/<svg/);assert.ok(e.byId.get(id)['aria-label']);}});
test('Idle horses remain in a stable standing pose',()=>{const e=start();const pose=plain(e.run('horsePose(warriors[0])'));e.run('for(let i=0;i<60;i++)update(1/60);');assert.deepEqual(plain(e.run('horsePose(warriors[0])')),pose);});
test('Horse hooves contact the terrain on both sides and over craters',()=>{const e=start();assert.equal(e.run("warriors.every(w=>{craters=[{x:w.x+w.facing*190,radius:70,depth:22}];const pose=horsePose(w);return [[-31,false],[26,true],[-29,false],[29,true]].every(([x,front])=>{const foot=horseHoof(w,pose,x,0,front);const worldY=w.y+pose.ground-54+pose.bob+foot.y;return Math.abs(worldY-(getTerrainY(w.x+pose.x+w.facing*foot.x)-foot.lift))<1e-8;});})"),true);});
test('Chariot collapse does not remove the horse',()=>{const e=start("globalThis.horseDrawCount=0;drawWarHorse=()=>horseDrawCount++;warriors[0].rathStage=3;warriors[0].collapseProgress=1;drawWarriorAndRatha(warriors[0]);");assert.equal(e.run('horseDrawCount'),1);});
test('Combat popups show numbers and suppress routine announcements',()=>{const e=start("floatingTexts=[];spawnFloatingText(0,0,'AGNI FIRE RAIN!');spawnFloatingText(0,0,'RATHA SHATTERED!');spawnFloatingText(0,0,'CHEST -19');spawnFloatingText(0,0,'BULLSEYE +100');");assert.equal(e.run('floatingTexts.length'),2);assert.deepEqual(plain(e.run('floatingTexts.map(t=>compactCombatLabel(t.text))')),['-19','+100']);});
test('Firing preserves the selected camera and full field does not auto-zoom',()=>{const e=start('overviewMode=true;fireArrow(warriors[0],-1.1,.8);');assert.equal(e.run('overviewMode'),true);e.run('startNewMatch();globalThis.zoomBefore=cam.targetZoom;fireArrow(warriors[0],-1.1,.8);for(let i=0;i<30;i++)update(1/60);');assert.equal(e.run('cam.targetZoom'),e.run('zoomBefore'));});
test('Short mobile landscape fits the arena by width instead of shrinking it into a box',()=>{const e=start('viewW=844;viewH=295;focusCameraOnWarrior(warriors[0],true);');assert.ok(e.run('cam.zoom')>.4);assert.equal(e.run('Math.abs((warriors[0].y-cam.y)*cam.zoom+viewH*.45-battleLayout().baseline)<1e-8'),true);});
test('Ground bounds cover every viewport edge on portrait and landscape screens',()=>{const e=environment();for(const [width,height] of [[320,568],[390,844],[844,295],[844,390],[1280,720],[1920,1080]]){e.run(`viewW=${width};viewH=${height};startNewMatch();`);assert.equal(e.run('(()=>{const b=terrainViewportBounds();return (b.left-cam.x)*cam.zoom+viewW*.5<0&&(b.right-cam.x)*cam.zoom+viewW*.5>viewW&&(b.bottom-cam.y)*cam.zoom+viewH*.45>viewH;})()'),true);}});
test('Resize events are coalesced into one frame',()=>{const callbacks=[];const e=environment({globals:{requestAnimationFrame:f=>{callbacks.push(f);return callbacks.length;}}});e.run('scheduleGameResize();scheduleGameResize();scheduleGameResize();');assert.equal(callbacks.length,1);});
test('Startup initializes the canvas, HUD and dialog focus',()=>{const e=environment();e.run('window.onload();');assert.equal(e.doc.activeElement.id,'mode-ai');assert.equal(e.byId.get('battleCanvas').inert,true);});
test('Campaign progresses through all four stages and restarts cleanly',()=>{
  const e=environment();e.run("gameMode='campaign';campaignStage=0;startNewMatch();");
  for(let i=0;i<4;i++){assert.equal(e.run('campaignStage'),i);e.run('warriors[1].hp=0;checkGameOver();');e.byId.get('btn-rematch').events.click[0]();}assert.equal(e.run('campaignStage'),0);
});
test('Matsya completes after exactly ten shots and displays trial statistics',()=>{
  const e=environment();e.run("gameMode='matsya';startNewMatch();for(let i=0;i<10;i++){fireArrow(warriors[0],-1.1,.4);projectiles.forEach(p=>p.alive=false);advanceTurn();}");assert.equal(e.run("gameState==='gameover'&&matsya.arrowsLeft===0&&!modalVictory.classList.contains('hidden')"),true);assert.equal(e.byId.get('stat-rounds').textContent,'10');
});
test('Matsya triple arrows score and increase the combo only once per shot',()=>{
  const e=environment();e.run("gameMode='matsya';startNewMatch();warriors[0].tapas=100;warriors[0].selectedAstra='naga';fireArrow(warriors[0],-.6,.8);obstacles=[];projectiles.forEach(p=>{p.x=matsya.x+50;p.y=matsya.y;p.vx=0;p.vy=0;});update(FIXED_STEP);");assert.equal(e.run('matsya.score'),100);assert.equal(e.run('matsya.streak'),1);
});
function pair(){
  const host=environment(),guest=environment();
  host.run("gameMode='online';localPlayerIdx=0;rtcConnected=true;peerCompatible=true;globalThis.outbound=[];setupDataChannel({readyState:'open',bufferedAmount:0,send:m=>outbound.push(m)});");
  guest.run("gameMode='online';localPlayerIdx=1;rtcConnected=true;peerCompatible=true;globalThis.outbound=[];setupDataChannel({readyState:'open',bufferedAmount:0,send:m=>outbound.push(m)});");
  function deliver(from,to){const messages=plain(from.run('outbound.splice(0)'));for(const m of messages)to.run(`rtcChannel.onmessage({data:${JSON.stringify(m)}});`);return messages.length;}
  function flush(){for(let n=0;n<12;n++)if(deliver(host,guest)+deliver(guest,host)===0)break;}
  host.run('beginHostMatch();');flush();return {host,guest,flush};
}
test('G04 Connected guest accepts authoritative start and snapshots',()=>{const {host,guest}=pair();assert.equal(guest.run('gameState'),'aiming');assert.equal(host.run('networkMatchId'),guest.run('networkMatchId'));assert.deepEqual(plain(host.run('warriors.map(w=>w.hp)')),plain(guest.run('warriors.map(w=>w.hp)')));});
test('G04 Different render rates preserve authoritative HP and turns',()=>{
  const {host,guest,flush}=pair();host.run("wind=0;obstacles=[];fireArrow(warriors[0],-.6,.95);");
  for(let n=0;n<210;n++){host.run('update(1/30);');guest.run('update(1/120);update(1/120);update(1/120);update(1/120);');flush();}
  host.run('publishSnapshot(true);');flush();assert.deepEqual(plain(host.run('warriors.map(w=>w.hp)')),plain(guest.run('warriors.map(w=>w.hp)')));assert.equal(host.run('turnId'),guest.run('turnId'));
});
test('G05 Valid guest movement spends host budget and is synchronized',()=>{
  const {host,guest,flush}=pair();host.run('advanceTurn();publishSnapshot(true);');flush();guest.run("sendAction('move',{direction:-1});");flush();host.run('update(.1);publishSnapshot(true);');flush();assert.ok(host.run('warriors[1].moveBudget')<175);assert.equal(host.run('warriors[1].moveBudget'),guest.run('warriors[1].moveBudget'));
});
test('G05 Guest can select an astra and fire once through the host',()=>{
  const {host,guest,flush}=pair();host.run('advanceTurn();publishSnapshot(true);');flush();guest.run("warriors[1].selectedAstra='agni';fireArrow(warriors[1],-2.5,.8);");flush();assert.equal(host.run('projectiles.length'),1);assert.equal(host.run("projectiles[0].astra.id"),'agni');assert.equal(host.run('warriors[1].tapas'),10);assert.equal(guest.run('guestPendingShot'),false);
});
test('G05 Wrong owner, stale turn, stale match and invalid numeric packets are ignored',()=>{
  const {host}=pair();host.run('advanceTurn();');
  host.run("const basePacket={matchId:networkMatchId,turnId,actor:1,sequence:1,action:'shot',angle:-2.5,power:.8,astraId:'normal'};handleRemoteAction({...basePacket,actor:0});handleRemoteAction({...basePacket,turnId:0});handleRemoteAction({...basePacket,matchId:'old'});handleRemoteAction({...basePacket,power:NaN});handleRemoteAction({...basePacket,sequence:2,power:2});");assert.equal(host.run('projectiles.length'),0);
});
test('G05 Replayed actions cannot consume a second shot',()=>{
  const {host}=pair();host.run("advanceTurn();const packet={matchId:networkMatchId,turnId,actor:1,sequence:1,action:'shot',angle:-2.5,power:.8,astraId:'agni'};handleRemoteAction(packet);handleRemoteAction(packet);");assert.equal(host.run('projectiles.length'),1);assert.equal(host.run('warriors[1].tapas'),10);
});
test('G05 Phase-invalid actions cannot start flight while paused',()=>{
  const {host,guest,flush}=pair();host.run('advanceTurn();publishSnapshot(true);');flush();host.run('openPauseMenu();');guest.run("sendAction('shot',{angle:-2.5,power:.8,astraId:'normal'});");flush();assert.equal(host.run('projectiles.length'),0);
});
test('G15 Disconnection pauses the match and provides offline recovery',()=>{
  const {guest}=pair();guest.run('handlePeerDisconnect();');assert.equal(guest.run("paused&&!rtcConnected&&!modalStart.classList.contains('hidden')"),true);guest.run("setModeUI('ai');startNewMatch();");assert.equal(guest.run("gameMode==='ai'&&!paused&&isHumanCanAim()"),true);
});
test('G15 Leaving online detaches old message handlers',()=>{
  const {guest}=pair();guest.run("globalThis.oldChannel=rtcChannel;handlePeerDisconnect();setModeUI('ai');startNewMatch();");assert.equal(guest.run("oldChannel.onmessage===null&&networkMatchId===''&&localPlayerIdx===0"),true);
});
test('P2P Rejected unaffordable shot receives an authoritative acknowledgement',()=>{
  const {host,guest,flush}=pair();host.run('advanceTurn();warriors[1].tapas=0;publishSnapshot(true);');flush();guest.run("warriors[1].tapas=100;warriors[1].selectedAstra='brahma';fireArrow(warriors[1],-2.5,.8);");flush();host.run('update(.1);publishSnapshot(true);');flush();assert.equal(host.run('projectiles.length'),0);assert.equal(guest.run('guestPendingShot'),false);assert.equal(guest.run('warriors[1].tapas'),0);
});
test('P2P Either player can pause and resume both simulations',()=>{
  const {host,guest,flush}=pair();guest.run('openPauseMenu();');flush();assert.equal(host.run('peerPaused'),true);guest.run('resumeMatch();');flush();assert.equal(host.run('peerPaused'),false);host.run('openPauseMenu();');flush();assert.equal(guest.run('peerPaused'),true);host.run('resumeMatch();publishSnapshot(true);');flush();assert.equal(guest.run('peerPaused'),false);
});
test('P2P Stale snapshots cannot roll the state backward',()=>{
  const {host,guest,flush}=pair();host.run('publishSnapshot(true);');const packet=host.run('outbound[0]');flush();host.run('advanceTurn();publishSnapshot(true);');flush();const turn=guest.run('turnId');guest.run(`rtcChannel.onmessage({data:${JSON.stringify(packet)}});`);assert.equal(guest.run('turnId'),turn);
});
test('P2P Guest rematch replaces the match ID and restores both players',()=>{
  const {host,guest,flush}=pair();const old=host.run('networkMatchId');host.run('warriors[1].hp=0;checkGameOver();publishSnapshot(true);');flush();guest.run("sendP2P({type:'rematch_req',matchId:networkMatchId});");flush();assert.notEqual(host.run('networkMatchId'),old);assert.equal(host.run('networkMatchId'),guest.run('networkMatchId'));assert.equal(guest.run('warriors[1].hp'),200);
});
test('All heroes, modes, astras, damage zones, weather and viewport code paths execute',()=>{
  const e=environment();e.run("for(const hero of Object.keys(HEROES)){selectedHeroes=[hero,hero];startNewMatch();if(!warriors.every(w=>Number.isFinite(w.hp)))throw Error('hero');}selectedHeroes=['arjuna','karna'];");
  e.run("for(const mode of ['ai','campaign','pvp','matsya']){setModeUI(mode);startNewMatch();render();}");
  e.run("for(const a of ASTRAS)for(const zone of ['head','arm','chest','leg','ratha','ground']){gameMode='pvp';startNewMatch();warriors[0].tapas=100;warriors[0].selectedAstra=a.id;fireArrow(warriors[0],-.6,.9);const p=projectiles[0];p.x=zone==='ground'?1000:warriors[1].x;p.y=zone==='ground'?getTerrainY(1000):warriors[1].y-100;handleImpact(p,zone==='ground'?null:warriors[1],zone==='ground'?null:zone);render();if(!warriors.every(w=>Number.isFinite(w.hp)))throw Error('damage');}");
  e.run("for(const width of [320,390,650,844,1280,1920])for(const w of ['clear','monsoon','gale']){viewW=width;viewH=width<651?844:390;gameMode='pvp';startNewMatch();weather=w;overviewMode=true;render();keyboardAim=true;drag.power=.8;render();}");
});
fs.writeFileSync(path.join(__dirname,'regression-results.json'),JSON.stringify({scope:'Assertions against actual game logic with DOM/canvas doubles and paired in-memory peer channels. No browser pixels, real WebRTC, audio or device performance tested.',results},null,2));
for(const r of results)console.log(`${r.status} ${r.name}${r.error?'\n'+r.error:''}`);
console.log(`${results.filter(r=>r.status==='PASS').length}/${results.length} checks passed.`);
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
