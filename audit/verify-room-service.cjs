// Registers and immediately releases an isolated test room; no user data is sent.
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code=Array.from({length:5},()=>alphabet[Math.floor(Math.random()*alphabet.length)]).join('');
const id='kurukshetra-v3-'+code;
let finished=false;
const deadline=setTimeout(()=>finish(false,'Signaling check timed out'),12000);
const socket=new WebSocket('wss://0.peerjs.com/peerjs?key=peerjs&id='+id+'&token=room-check-'+Date.now()+'&version=1.5.5');
function finish(ok,message){if(finished)return;finished=true;clearTimeout(deadline);try{socket.close();}catch(_){}console.log(JSON.stringify({ok,message}));process.exitCode=ok?0:1;}
socket.addEventListener('message',event=>{try{const m=JSON.parse(String(event.data));if(m.type==='OPEN')finish(true,'Public signaling accepted a five-character test room registration');else if(['ERROR','ID-TAKEN','INVALID-KEY'].includes(m.type))finish(false,'Signaling rejected the test registration: '+m.type);}catch(_){}});
socket.addEventListener('error',()=>finish(false,'Public signaling could not be reached from this environment'));
