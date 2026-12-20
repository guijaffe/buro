const styles=[
 ['curls.jpg','Свободные кудри','Мужчина с кудрявыми волосами в профиль','«Хочу оставить кудри и объём сверху. Вокруг ушей чуть короче, а на затылке пусть останется мягкий край».','Обсудите длину на сухих волосах. После мытья завитки станут короче.'],
 ['short.jpg','Короткая классика','Короткая мужская стрижка с открытыми висками','«Сделайте виски и затылок покороче, с плавным переходом. Сверху оставьте столько, чтобы можно было уложить набок».','Покажите на виске, до какой высоты хотите убрать длину.'],
 ['long.jpg','Объём сверху','Мужская стрижка с объёмной чёлкой, зачёсанной назад','«Оставьте длинную чёлку, чтобы я мог зачёсывать её назад. По бокам уберите объём, но без выбритых висков».','Скажите, сколько времени вы готовы тратить на укладку по утрам.']
]
const $=id=>document.getElementById(id)
let current=0,start
function flip(value){
 $('card').setAttribute('aria-pressed',String(value))
 $('flip').textContent=value?'Вернуться к фото':'Что сказать мастеру?'
}
function show(step){
 current=(current+step+styles.length)%styles.length
 const [src,title,alt,request,tip]=styles[current]
 flip(false)
 $('photo').src=src;$('photo').alt=alt
 $('name').textContent=title;$('count').textContent='0'+(current+1)+' / 03'
 $('tip').textContent=tip;$('request').textContent=request
 if(step&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
 $('card').animate([{transform:'translateX('+step*15+'%) rotate('+step*6+'deg)',opacity:.45},{transform:'none',opacity:1}],{duration:340,easing:'ease-out'})
}
$('card').onclick=$('flip').onclick=()=>flip($('card').getAttribute('aria-pressed')!=='true')
$('prev').onclick=()=>show(-1);$('next').onclick=()=>show(1)
$('card').onkeydown=e=>{if(e.key==='ArrowRight')show(1);if(e.key==='ArrowLeft')show(-1)}
$('card').addEventListener('touchstart',e=>start=e.touches[0].clientX,{passive:true})
$('card').addEventListener('touchend',e=>{let dx=start-e.changedTouches[0].clientX;if(Math.abs(dx)>45){e.preventDefault();show(Math.sign(dx))}},{passive:false})
show(0)
