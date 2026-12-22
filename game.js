import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const $=id=>document.getElementById(id);
const screens=['menu','game','team','settings'];
function show(id){screens.forEach(s=>$(s).classList.toggle('hidden',s!==id));}
$('playBtn').onclick=()=>startGame();$('teamBtn').onclick=()=>show('team');$('settingsBtn').onclick=()=>show('settings');$('teamPlay').onclick=()=>startGame();document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>show('menu'));
let scene,camera,renderer,clock,raf,player,ball,ballVel=new THREE.Vector3(),players=[],opponents=[],field,modelRoot,scoreA=0,scoreB=0,elapsed=0,paused=false,celebrating=false,goalCount=0,shake=0;
const keys={},joy={x:0,y:0},state={quality:'medium',sprint:false};
function mat(color,roughness=.8){return new THREE.MeshStandardMaterial({color,roughness});}
function box(w,h,d,m,x,y,z){let o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o;}
function makePlayer(color,x,z,number,isUser=false){let g=new THREE.Group();let shirt=mat(color),skin=mat(0xc58d68),shorts=mat(0x17212b),sock=mat(color);let torso=new THREE.Mesh(new THREE.CapsuleGeometry(.36,.55,4,8),shirt);torso.position.y=1.25;g.add(torso);let head=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),skin);head.position.y=1.92;g.add(head);for(let side of [-1,1]){let leg=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.52,3,7),shorts);leg.position.set(side*.16,.52,0);g.add(leg);let arm=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.48,3,7),shirt);arm.position.set(side*.43,1.3,0);arm.rotation.z=side*.12;g.add(arm)}g.position.set(x,0,z);g.userData={number,isUser,home:new THREE.Vector3(x,0,z),speed:4.1,phase:Math.random()*6};scene.add(g);return g;}
function buildWorld(){
 scene=new THREE.Scene();scene.background=new THREE.Color(0x9bb4c1);scene.fog=new THREE.Fog(0x9bb4c1,45,100);
 camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,160);
 renderer=new THREE.WebGLRenderer({antialias:state.quality!=='low'});renderer.setPixelRatio(Math.min(devicePixelRatio,state.quality==='high'?2:1.35));renderer.shadowMap.enabled=state.quality!=='low';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;$('stage').innerHTML='';$('stage').appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xdcecff,0x30462e,2));let sun=new THREE.DirectionalLight(0xffedca,2.3);sun.position.set(-15,28,-12);sun.castShadow=renderer.shadowMap.enabled;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
 // gramado e linhas
 box(34,.25,56,mat(0x17653a),0,-.18,0);
 let lineMat=new THREE.MeshBasicMaterial({color:0xffffff});function line(w,d,x,z){let l=new THREE.Mesh(new THREE.BoxGeometry(w,.018,d),lineMat);l.position.set(x,-.04,z);scene.add(l)}
 line(30,.08,0,0);line(.08,50,0,0);line(30,.08,0,-25);line(30,.08,0,25);line(.08,16,0,-17);line(.08,16,0,17);line(30,.08,0,-17);line(30,.08,0,17);
 let circle=new THREE.Mesh(new THREE.RingGeometry(4.9,5,.64,64),lineMat);circle.rotation.x=-Math.PI/2;circle.position.y=-.045;scene.add(circle);
 // gols
 for(let z of [-26,26]){let goal=new THREE.Group();let frame=mat(0xffffff);for(let x of [-3.7,3.7]){let p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,2.6,8),frame);p.position.set(x,1.3,z);goal.add(p)}let cross=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,7.4,8),frame);cross.rotation.z=Math.PI/2;cross.position.set(0,2.6,z);goal.add(cross);scene.add(goal)}
 // arquibancadas e torcida pontilhada
 for(let side of [-1,1]){box(5,5,58,mat(0x26323a),side*20,2.2,0);for(let i=0;i<190;i++){let x=side*(17.8+Math.random()*4),z=-27+Math.random()*54,y=4.8+Math.random()*1.2;let dot=new THREE.Mesh(new THREE.BoxGeometry(.22,.24,.22),mat([0xd5b55e,0xe8e8e8,0x234b8a,0xb53b34][i%4]));dot.position.set(x,y,z);scene.add(dot)}}
 players=[];opponents=[];
 player=makePlayer(0xd4ad4e,0,8,10,true);players.push(player);
 for(let i=0;i<4;i++)players.push(makePlayer(0xd4ad4e,[-9,-4,4,9][i],10+(i%2)*5, i+2));
 for(let i=0;i<5;i++)opponents.push(makePlayer(0x2d67b1,[-10,-5,0,5,10][i],-5+(i%2)*5,i+1));
 ball=new THREE.Mesh(new THREE.SphereGeometry(.22,18,14),mat(0xffffff,.35));ball.position.set(0,.24,7);ball.castShadow=true;scene.add(ball);
 // import uploaded GLB as controllable player visual (fallback procedural remains)
 new GLTFLoader().load('assets/barcelona-rising-star.glb',g=>{if(!player)return;modelRoot=g.scene;let b=new THREE.Box3().setFromObject(modelRoot),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());modelRoot.position.sub(center);let scale=2.05/Math.max(size.y,.001);modelRoot.scale.setScalar(scale);modelRoot.position.y=.03;player.children.forEach(c=>c.visible=false);player.add(modelRoot);},undefined,e=>console.warn('Não foi possível carregar o GLB:',e));
}
function resize(){if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
function startGame(){show('game');scoreA=scoreB=elapsed=goalCount=0;paused=false;celebrating=false;$('score').textContent='GOLD 0 — 0 BLUE';$('clock').textContent='00:00';$('pausePanel').classList.add('hidden');$('celebrate').classList.add('hidden');state.quality=$('quality').value;buildWorld();resize();clock=new THREE.Clock();if(raf)cancelAnimationFrame(raf);loop();}
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1300)}
function act(kind){if(paused||celebrating)return;let near=ball.position.distanceTo(player.position)<2.2;
 if(kind==='shoot'||kind==='pass'){if(near){let dir=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),player.rotation.y);if(kind==='shoot'){ballVel.copy(dir.multiplyScalar(14));ballVel.y=3.5;toast('CHUTE!')}else{ballVel.copy(dir.multiplyScalar(8));toast('PASSE!')}}else toast('CHEGUE PERTO DA BOLA');}
 if(kind==='tackle'){let target=opponents.sort((a,b)=>a.position.distanceTo(player.position)-b.position.distanceTo(player.position))[0];if(target&&target.position.distanceTo(player.position)<2.5){ball.position.copy(target.position);ball.position.y=.25;ballVel.set(0,0,0);toast('DESARME PERFEITO!')}else toast('APROXIME-SE DO ADVERSÁRIO')}
 if(kind==='switch')toast('JOGADOR CONTROLADO: 10');
}
$('shootBtn').onclick=()=>act('shoot');$('passBtn').onclick=()=>act('pass');$('tackleBtn').onclick=()=>act('tackle');$('switchBtn').onclick=()=>act('switch');$('sprintBtn').onpointerdown=()=>state.sprint=true;$('sprintBtn').onpointerup=$('sprintBtn').onpointerleave=()=>state.sprint=false;
$('pauseBtn').onclick=()=>{paused=true;$('pausePanel').classList.remove('hidden')};$('resumeBtn').onclick=()=>{paused=false;$('pausePanel').classList.add('hidden');clock.getDelta()};$('quitBtn').onclick=()=>{if(raf)cancelAnimationFrame(raf);show('menu')};
$('celebrateBtn').onclick=()=>{$('celebrate').classList.add('hidden');celebrating=false;player.position.set(0,0,10);ball.position.set(0,.25,9);ballVel.set(0,0,0)};
function score(team){if(team==='gold')scoreA++;else scoreB++;goalCount++;$('score').textContent=`GOLD ${scoreA} — ${scoreB} BLUE`;let late=elapsed>85,important=goalCount>1||late;$('goalTitle').textContent=late&&team==='gold'?'VIRADA NOS MINUTOS FINAIS!':goalCount===1&&team==='gold'?'ABRINDO O PLACAR!':'GOOOOOOL!';$('goalText').textContent=important?'A TORCIDA EXPLODE! QUE MOMENTO INESQUECÍVEL!':'A torcida comemora!';$('celebrate').classList.remove('hidden');celebrating=true;shake=1.3;toast('GOL!');}
function loop(){raf=requestAnimationFrame(loop);let dt=Math.min(clock.getDelta(),.04);if(!paused&&!celebrating){elapsed+=dt;let sec=Math.floor(elapsed);$('clock').textContent=`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;
 let dx=joy.x+(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),dz=joy.y+(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);let v=new THREE.Vector3(dx,0,dz);if(v.length()>1)v.normalize();let speed=state.sprint?7:4.4;player.position.x=THREE.MathUtils.clamp(player.position.x+v.x*speed*dt,-14,14);player.position.z=THREE.MathUtils.clamp(player.position.z+v.z*speed*dt,-23,23);if(v.lengthSq()>.01){player.rotation.y=Math.atan2(v.x,v.z);player.userData.phase+=dt*12;}
 // teammate AI moves toward ball, opponents press
 for(let p of players.slice(1)){let target=ball.position.clone();target.z=Math.max(4,Math.min(18,target.z+4));moveToward(p,target,2.2,dt)}
 for(let p of opponents){let target=ball.position.clone();target.z-=1.5;moveToward(p,target,2.6,dt)}
 // ball friction / gravity
 ball.position.addScaledVector(ballVel,dt);ballVel.multiplyScalar(Math.pow(.985,dt*60));ballVel.y-=9.8*dt;if(ball.position.y<.22){ball.position.y=.22;if(ballVel.y<0)ballVel.y*=-.42;if(Math.abs(ballVel.y)<.7)ballVel.y=0}
 // player touches
 if(ball.position.distanceTo(player.position)<1.05&&ball.position.y<1.1&&ballVel.length()<5){ball.position.x=player.position.x;ball.position.z=player.position.z+1.05;ballVel.multiplyScalar(.5)}
 // goal line
 if(Math.abs(ball.position.z)>25.7&&Math.abs(ball.position.x)<3.6){score(ball.position.z>0?'gold':'blue');ballVel.set(0,0,0)}
 if(Math.abs(ball.position.x)>16||Math.abs(ball.position.z)>29){ball.position.set(0,.25,0);ballVel.set(0,0,0)}
 }
 let target=new THREE.Vector3(player.position.x,0,player.position.z-9);let desired=new THREE.Vector3(player.position.x,7,player.position.z-11);camera.position.lerp(desired,.08);camera.lookAt(player.position.x,0,player.position.z+5);
 if(shake>0){camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake*.5;shake=Math.max(0,shake-.035)}
 if(renderer)renderer.render(scene,camera);
}
function moveToward(p,t,s,dt){let d=t.clone().sub(p.position);d.y=0;if(d.length()>1.2){d.normalize();p.position.addScaledVector(d,s*dt);p.rotation.y=Math.atan2(d.x,d.z)}}
window.addEventListener('keydown',e=>keys[e.key]=true);window.addEventListener('keyup',e=>keys[e.key]=false);window.addEventListener('resize',resize);
const stick=$('stick'),nub=$('nub');let pointer=null;stick.addEventListener('pointerdown',e=>{pointer=e.pointerId;stick.setPointerCapture(pointer);updateJoy(e)});stick.addEventListener('pointermove',e=>{if(pointer===e.pointerId)updateJoy(e)});function updateJoy(e){let r=stick.getBoundingClientRect(),x=e.clientX-(r.left+r.width/2),y=e.clientY-(r.top+r.height/2),max=35,len=Math.hypot(x,y),k=Math.min(1,max/(len||1));joy.x=x*k/max;joy.y=y*k/max;nub.style.transform=`translate(${x*k}px,${y*k}px)`}function release(){pointer=null;joy.x=joy.y=0;nub.style.transform=''}stick.addEventListener('pointerup',release);stick.addEventListener('pointercancel',release);
