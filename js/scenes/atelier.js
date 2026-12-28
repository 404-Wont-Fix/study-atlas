// Original vector cutouts. Icon data is geometry, never HTML from the vocabulary.
const atelier=(()=>{
const svg=(s,v='0 0 100 100')=>`<svg aria-hidden="true" viewBox="${v}" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`
const ink='#273044',gold='#f6bb52',red='#df6249',mint='#4cb9a4',milk='#fff1c8'
const path=(d,f,s=ink,w=3)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`
const dot=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`
const box=(x,y,w,h,f,r=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const shapes={
apple:path('M50 30Q9 9 12 52T48 85Q81 99 88 53T50 30',red)+path('M50 33Q57 6 80 11Q74 28 50 27L44 9',mint)+dot(30,42,6,milk),
book:path('M10 24L70 9L90 23V82L30 94L10 81Z',red)+path('M13 25L32 35L88 23L70 14Z',milk)+path('M32 36V91M47 52L75 46M47 62L66 58','none',gold,5),
pen:path('M12 88L22 64L68 10L89 27L40 79Z',gold)+path('M22 64L12 88L40 79ZM62 17L82 34L89 27L68 10Z',red),
bag:path('M34 28V17Q50 -3 66 17V28M14 80V37Q17 18 50 18T86 37V80Q86 92 70 92H30Q14 92 14 80',mint)+box(25,48,50,33,gold,9)+box(30,55,40,4,ink)+dot(50,32,6,milk),
water:path('M50 6Q-20 91 50 92Q120 91 50 6','#5cbdea')+path('M32 57Q26 68 40 77','none',milk,6),
cup:path('M68 35Q105 31 87 57L63 68M11 22H76L68 86H21Z',red)+box(21,36,45,12,gold),
bus:path('M6 76V27Q6 16 20 16H79Q94 18 94 39V76Z',gold)+rep(3,i=>box(12+i*27,26,22,24,ink))+[25,76].map(x=>dot(x,76,12,ink)+dot(x,76,5,milk)).join(''),
box:path('M7 26L48 10L93 26V74L50 93L7 74Z M7 26L50 44L93 26M50 44V93','#cc864d')+path('M30 19L69 36V56','none',milk,9),
school:path('M15 87V39L50 12L85 39V87Z',gold)+path('M6 43L50 9L94 43','none',red,10)+box(39,53,22,35,ink)+dot(50,35,8,milk),
desk:path('M14 39V88H23V39H77V88H86V39Z','#956642')+box(5,29,90,20,gold),
food:path('M7 44Q51 -9 93 44Z M8 64H92Q90 88 73 88H28Q10 88 8 64Z',gold)+box(6,45,88,9,mint)+box(9,55,82,9,red)
}
for(const k of ['dog','cat','friend','student','teacher']){
const pet=['dog','cat'].includes(k)
shapes[k]=(pet?path(k==='cat'?'M14 55L14 8L50 29L86 8V55Z':'M38 24Q-2 9 6 61L25 69M62 24Q102 9 94 61L75 69','#995739'):dot(50,45,42,ink)+box(16,71,68,25,k==='teacher'?mint:red,14))+dot(50,pet?56:47,pet?36:32,pet?gold:'#ffc496')+dot(37,49,4,ink)+dot(63,49,4,ink)+path('M42 62Q50 71 58 62','none')+(pet?dot(50,56,4,ink):path('M18 38Q45 41 53 22L81 40Q79 8 47 8T18 38',ink))
}
shapes.home=path('M14 88V40L50 9L86 40V88Z',milk)+path('M7 44L50 9L93 44','none',red,11)+box(37,48,27,40,mint)
shapes.teacher+=path('M20 50H80','none',ink,2)+[37,63].map(x=>`<circle cx="${x}" cy="50" r="10" stroke="${ink}" stroke-width="3" fill="none"/>`).join('')+path('M41 81L50 86L59 81V94L50 89L41 94Z',gold)
shapes.student+=path('M4 19L48 2L96 19L48 32Z M88 20V46',mint)
shapes.friend+=path('M24 38L25 15L35 26L49 19L47 32Z',red)

shapes.banana=path('M20 77Q80 85 76 11L86 7Q99 106 20 85Z',gold)
shapes.egg=path('M50 8C20 8 0 90 50 90S80 8 50 8',milk)+dot(50,61,17,gold)
shapes.ball=dot(50,50,40,red)+path('M15 34Q58 38 77 76M46 11Q39 54 19 74M12 59Q55 70 87 38','none',milk,5)
shapes.sun=rep(10,i=>`<g transform="rotate(${i*36} 50 50)">${box(47,4,6,14,gold)}</g>`)+dot(50,50,28,gold)
shapes.tree=box(44,44,12,53,'#793c22')+dot(50,28,25,mint)+dot(31,46,23,'#2f816c')+dot(67,44,25,mint)
shapes.moon=path('M66 9C-17 8 0 112 78 82Q87 77 93 66C32 84 26 16 66 9Z',milk)
shapes.fish=path('M12 30L34 45Q71 8 94 50Q71 89 34 56L12 72Z',red)+dot(73,44,5,ink)
shapes.clock=dot(50,50,43,ink)+dot(50,50,37,milk)+path('M50 21V50L67 64','none',red,7)
const icon=(word,key='')=>svg(shapes[Object.hasOwn(shapes,key)?key:word.toLowerCase()]||shapes.book)
function landscape(rail=false){
return svg(`<defs><linearGradient id="dusk8" x2="0" y2="1"><stop stop-color="${rail?'#263361':'#439caa'}"/><stop offset="1" stop-color="${rail?'#fa9a68':'#ffe6ae'}"/></linearGradient></defs>`+
box(0,0,960,330,'url(#dusk8)')+dot(711,120,91,'#ffeab921')+dot(711,120,63,'#ffedbc')+rep(43,i=>dot(i*137%960,i*i%130,1+i%2,'#fff7c7aa'))+
path('M0 133L122 40L282 165L387 90L536 175L579 137L741 211L888 65L960 139V330H0Z',rail?'#845575':'#70a690','none')+
path('M0 87L199 212L288 147L460 236L713 185L814 139L960 190V330H0Z',rail?'#42385b':'#327875','none')+
rep(33,i=>{let x=31*i,y=215+Math.sin(i/6)*25;return path(`M${x} ${y}l18 -${35+i*71%57}l19 80h-37Z`,rail?'#202d49':'#205859','none')})+
(rail?box(0,212,960,118,'#111f39')+
rep(24,i=>box(i*40,206,3,18,'#121d32'))+box(0,204,960,3,'#192639')+
rep(8,i=>path(`M${120*i+12} 330v-52a48 48 0 0 1 96 0v52`,'#995977','#583856',5))+
rep(5,i=>`<g transform="translate(${i*230+20} 0)">`+box(0,124,5,90,ink)+box(-8,117,38,4,ink)+box(16,121,12,18,gold)+dot(22,130,28,'#ffce6933')+dot(22,130,6,milk)+'</g>')+
`<g class="express8">`+rep(6,i=>`<g transform="translate(${i*88} 179)">`+box(0,0,86,31,red)+box(0,-3,86,5,ink)+rep(6,j=>box(5+j*13,6,9,13,milk))+dot(16,30,6,ink)+dot(62,30,6,ink)+'</g>')+'</g>':
rep(9,i=>`<g transform="translate(${i*122-29} ${174+i*73%43})">`+box(0,0,93,87,['#f0b35e','#bd6554','#56868c'][i%3])+path('M-9 0L42 -37L102 0Z',ink,'none')+rep(4,j=>box(8+21*j,14,12,19,milk))+box(38,45,18,38,ink)+'</g>'))+
box(0,255,960,77,rail?'#192336':'#cc8758')+rep(4,i=>box(0,256+21*i,960,3,'#21182838')),'0 0 960 330').replace('<svg ','<svg preserveAspectRatio="xMidYMid slice" ')
}
const engine=svg(box(10,34,60,33,red)+box(49,12,42,55,red)+box(55,18,28,21,milk)+box(44,6,52,9,ink)+box(16,11,13,24,ink)+box(9,9,27,9,gold)+box(2,62,96,7,gold)+[18,47,79].map(x=>dot(x,69,13,ink)+dot(x,69,8,gold)+dot(x,69,4,red)).join(''),'0 0 100 84')
const flower=(l,i)=>svg(box(48,77-l*9,4,l*9+6,'#477859')+rep(l,j=>`<g transform="translate(50 ${74-j*7}) scale(${j%2?1:-1} 1)">`+path('M0 0Q3 -19 26 -17Q24 0 0 0',j%2?'#6fa065':'#458c77','none')+'</g>')+(l>=4?rep(6,j=>`<g transform="rotate(${j*60} 50 27)">`+dot(50,14,l===5?11:6,[red,gold,'#9a73bc'][i%3])+'</g>')+dot(50,27,9,gold):'')+path('M30 79H70L64 99H36Z','#bd634b','none')+box(26,76,48,7,'#ec996b'))
return {icon,shapes,landscape,engine,flower,box,dot,path,svg,rep}
})()
function iconKey8(word){return localStorage.getItem(prefix+'art8:'+word.toLowerCase())||word.toLowerCase()}
function valid8(d){return d.length<=2400&&/^[Mm][MmLlHhVvCcSsQqTtAaZz0-9., +\n-]+$/.test(d)&&CSS.supports('d','path("'+d.replaceAll('\n',' ')+'")')}
function path8(w){const d=localStorage.getItem(prefix+'path8:'+w.toLowerCase())||'';return d&&valid8(d)?d:''}
function hasArt8(w){return Object.hasOwn(atelier.shapes,iconKey8(w))||!!path8(w)}
function artFor8(w){const d=path8(w);return d?atelier.svg(atelier.path(d,'#fbb955')):atelier.icon(w,iconKey8(w))}
function strike8(el,c){
 if(!el||matchMedia('(prefers-reduced-motion:reduce)').matches||el.closest('.still7'))return
 const arm=document.createElement('i');arm.className='arm8';el.append(arm)
 const angle=((c.toLowerCase().charCodeAt(0)-109)*3)||0
 arm.animate([{rotate:angle+'deg',scale:'1 .12'},{rotate:'0deg',scale:'1 1',offset:.36},{rotate:'0deg',scale:'1 .95',offset:.56},{rotate:angle+'deg',scale:'1 .12'}],155).onfinish=()=>arm.remove()
}
