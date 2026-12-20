import * as T from './three.js'
import {RoundedBoxGeometry} from './box.js'
import {RoomEnvironment} from './room.js'
const host=document.querySelector('.model'),canvas=host.querySelector('canvas')
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.1
const scene=new T.Scene(),camera=new T.OrthographicCamera()
scene.environment=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.025).texture
const chair=new T.Group()
scene.add(chair)
function mat(color,metalness=0,roughness=.5){return new T.MeshStandardMaterial({color,metalness,roughness})}
const chrome=mat(0xe3e1dc,1,.135),steel=mat(0x858480,.96,.26),black=mat(0x191714,.23,.45),wood=mat(0x71381d,.08,.32),leather=mat(0xb34520,0,.43),trim=mat(0x77290e,0,.4)
const grain=new Uint8Array(256*256)
crypto.getRandomValues(grain.subarray(0,32768));crypto.getRandomValues(grain.subarray(32768))
const map=new T.DataTexture(grain,256,256,T.RedFormat)
map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(3,3);map.needsUpdate=true
leather.bumpMap=map;leather.bumpScale=.0014
function add(g,m,x,y,z,p=chair){const a=new T.Mesh(g,m);p.add(a);a.position.set(x,y,z);return a}
function box(w,h,d,r,m,x,y,z,p){return add(new RoundedBoxGeometry(w,h,d,5,r),m,x,y,z,p)}
function cyl(a,b,h,m,x,y,z,p){return add(new T.CylinderGeometry(a,b,h,80),m,x,y,z,p)}
function tube(points,r,m,p){return add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),64,r,14),m,0,0,0,p)}
function profile(points,m){add(new T.LatheGeometry(points.map(v=>new T.Vector2(...v)),120),m,0,0,0)}
cyl(.91,.92,.065,black,0,.04,0)
profile([[.92,.057],[.92,.083],[.905,.105],[.87,.114],[.84,.12],[.67,.142],[.44,.19],[.32,.236],[.28,.27],[.26,.3],[0,.3]],chrome)
cyl(.265,.29,.04,black,0,.29,0);cyl(.24,.26,.38,chrome,0,.49,0)
cyl(.255,.255,.045,steel,0,.68,0);cyl(.16,.16,.32,chrome,0,.82,0)
cyl(.32,.23,.13,black,0,.973,0)
tube([[-.21,.39,0],[-.31,.37,-.43],[-.27,.34,-.78],[0,.34,-.82],[.27,.34,-.78],[.31,.37,-.43],[.21,.39,0]],.033,chrome)
box(.43,.075,.15,.035,black,0,.35,-.84)
box(1.59,.16,1.4,.077,black,0,1.09,0)
box(1.73,.124,1.53,.06,chrome,0,1.18,0)
box(1.72,.083,1.53,.041,trim,0,1.253,0)
box(1.76,.31,1.57,.14,leather,0,1.403,0)
const back=new T.Group();chair.add(back);back.position.set(0,1.45,-.59);back.rotation.x=-.145
box(1.77,1.36,.21,.103,wood,0,.705,-.16,back)
box(1.816,1.391,.12,.059,chrome,0,.71,-.092,back)
box(1.83,1.4,.285,.135,leather,0,.715,.02,back)
for(let i=-4;i<=4;i++){
 box(.166,1.135,.19,.082,leather,i*.166,.723,.112,back)
 box(.161,.105,1.19,.052,leather,i*.16,1.523,-.014)
}
for(let s of [-1,1]){
 box(.202,1.337,.32,.1,leather,s*.807,.72,.066,back)
 box(.074,.36,.065,.016,chrome,s*.16,1.505,-.094,back)
 box(.132,.12,.115,.028,steel,s*.16,1.405,-.094,back)
 const x=s*.927
 box(.12,.235,1.43,.055,chrome,x,1.215,0)
 box(.105,.142,1.29,.046,black,x+s*.016,1.217,0)
 tube([[x,1.24,-.47],[x,1.49,-.47],[x,1.86,-.45],[x,1.94,-.32],[x,1.94,.39],[x,1.87,.56],[x,1.33,.58],[x,1.23,.5]],.066,chrome)
 box(.2,.095,1.41,.047,chrome,x,1.94,.014)
 box(.25,.126,1.49,.062,wood,x,2.016,.01)
 box(.24,.11,1.44,.054,leather,x,2.09,.01)
 for(let z of [-.48,.53]){
 cyl(.084,.084,.055,chrome,x+s*.065,1.22,z).rotation.z=Math.PI/2
 cyl(.035,.035,.058,steel,x+s*.068,1.22,z).rotation.z=Math.PI/2
 }
 tube([[s*.6,1.15,.45],[s*.6,1.045,.84],[s*.6,.54,1.17],[s*.6,.46,1.28],[s*.6,.46,1.62]],.047,chrome)
}
box(.98,.34,.19,.087,wood,0,1.719,-.094,back)
box(1.04,.382,.285,.14,leather,0,1.73,.014,back)
box(1.18,.59,.117,.05,chrome,0,.842,1.016).rotation.x=-.56
box(1.1,.54,.144,.065,black,0,.85,1.05).rotation.x=-.56
box(1.04,.48,.15,.073,leather,0,.86,1.085).rotation.x=-.56
box(1.31,.095,.57,.047,chrome,0,.45,1.465)
box(1.235,.055,.506,.027,black,0,.508,1.465)
for(let i=-11;i<=11;i++)box(.026,.016,.43,.007,steel,i*.05,.541,1.465)
tube([[.99,1.22,-.48],[1.09,1.26,-.46],[1.13,1.52,-.22],[1.13,1.6,-.13]],.025,chrome)
cyl(.051,.046,.277,black,1.13,1.634,-.099).rotation.x=.74
const light=new T.DirectionalLight(0xfff0da,2.15);light.position.set(-4,7,3);scene.add(light)
const rim=new T.DirectionalLight(0xffebdc,1.6);rim.position.set(4,4,-4);scene.add(rim)
camera.position.set(0,4.4,11);camera.lookAt(0,1.66,0)
camera.near=.1;camera.far=50
let angle=-.72,drag
function render(){chair.rotation.y=angle;renderer.render(scene,camera)}
new ResizeObserver(()=>{let w=host.clientWidth,h=host.clientHeight,r=w/h,k=Math.max(1.91,1.77/r);Object.assign(camera,{left:-k*r,right:k*r,top:k,bottom:-k});camera.updateProjectionMatrix();renderer.setSize(w,h,false);render()}).observe(host)
canvas.onpointerdown=e=>{drag=[e.clientX,angle];canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{if(drag){angle=drag[1]+(e.clientX-drag[0])*.012;render()}}
canvas.onlostpointercapture=()=>drag=null
canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){angle+=e.key==='ArrowLeft'?-.2:.2;render()}}
document.querySelectorAll('.colors button').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('.colors button').forEach(a=>a.setAttribute('aria-pressed',a===b))
 leather.color.set(b.dataset.color);trim.color.copy(leather.color).multiplyScalar(.5);render()
})
