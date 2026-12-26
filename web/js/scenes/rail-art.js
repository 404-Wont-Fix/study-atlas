// The line is drawn in depth order. Each stop has a stable seed and horizon.
const RailArt=(()=>{
 const many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const rect=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
 const disk=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
 const path=(d,c,stroke='none',w=1)=>`<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}"/>`
 const group=(x,y,s,body)=>`<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`
 const grad=(k,...colors)=>`<linearGradient id="nl${k}" x2="0" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
 const inky='#101e30',brass='#ffcd76',cream='#ffe9ae'
 const palettes=[
 ['晚霞港','#183661','#b47890','#ffc377','#84708d','#464869','#263450'],
 ['松林峡','#102f46','#487f87','#ffe2a5','#63858c','#375865','#1a3446'],
 ['云顶桥','#27436c','#858cbb','#ffe2c0','#9795ad','#5f6790','#2c365a'],
 ['雪岭关','#182c5b','#526da0','#f9bfad','#8684ae','#505789','#202f59'],
 ['极光湾','#081a41','#277791','#96ddca','#456988','#304468','#132744'],
 ['月光湖','#101534','#453f80','#e5a4a4','#67568f','#393967','#1d244b']
 ]
 function station(i,n){return palettes[i===n-1&&n>1?5:i%6]}
 function panorama(index,count){
  const [name,zenith,mid,glow,rock,hill,pine]=station(index,count)
  let seed=723+index*73
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const mx=index%2?370:1070,my=164
  const tree=color=>path('M0 0L-9 30L-4 28L-16 50L-8 47L-23 72L-14 69L-27 94L-3 89V107H3V89L29 94L15 69L24 72L8 47L16 50L5 28L10 30Z',color)
  const town=many(24,i=>{
   const h=22+Math.floor(rnd()*32),c=rnd()>.5?hill:pine
   return group(7+i*58,390-rnd()*25,1,rect(0,-h,50,h+36,c)+path(`M-5 -${h}l20 -19h24l18 19Z`,pine)+
    rect(36,-h-18,6,16,pine)+many(3,j=>rect(6+j*15,7-h,6,10,rnd()<.65?brass:inky)))
  })
  const lamp=group(1330,510,1,rect(-8,-201,16,213,"#756056",3)+rect(-6,-202,3,212,"#c59457")+rect(-5,-202,10,210,inky)+rect(-10,-45,20,50,inky,4)+rect(-11,-48,22,6,'#ac8046')+path('M0 -142Q-6 -192 -59 -186M-60 -188H5','none',inky,6)+rect(-52,-187,3,24,inky)+path('M-70 -151L-51 -169L-32 -151L-38 -118H-65Z',cream,inky,5)+disk(-52,-139,48,'url(#nlHalo)')+path('M-70 -151H-32M-52 -150V-118','none',inky,3)+disk(0,-206,7,brass))
  const tower=group(index%2?1205:202,398,1,rect(-22,-113,44,120,pine)+rect(-25,-113,50,7,inky)+path('M-27 -113L0 -178L27 -113Z',pine)+rect(-2,-192,4,24,pine)+disk(0,-193,4,cream)+disk(0,-88,16,inky)+disk(0,-88,13,cream)+path('M0 -98v10l7 5','none',inky,3)+many(3,i=>rect(-15+12*i,-54,6,23,brass,3)))
  const ridge=(base,scale,color)=>path('M-30 510'+many(47,i=>`L${i*34-30} ${base+Math.sin(i*.4+index)*scale-rnd()*scale*.33}`)+'V530Z',color)
  const stars=many(170,i=>{
   const x=rnd()*1440,y=rnd()*235
   return i%16?disk(x,y,rnd()*1.55,'#fff7d8b3'):group(x,y,.5+rnd(),path('M0 -7Q0 0 5 0Q0 0 0 7Q0 0 -5 0Q0 0 0 -7',cream))
  })
  const peaks=many(9,i=>{
   const x=i*182-20,h=151+rnd()*103
   return group(x,h,1,path('M-195 210L-114 105L-82 91L-62 57L-39 49L0 0L42 40L70 54L111 106L215 210Z',rock)+path('M0 0L42 40L70 54L111 106L215 210H5L-32 139L-9 112L-24 96L10 45Z',hill)+path('M-82 91L-62 57L-39 49L0 0L42 40L70 54L111 106L52 69L38 72L20 46L15 67L-5 36L-33 74L-29 56Z','#ffe4cbcb'))
  })
  const pines=(y,size,color,n)=>many(n,i=>{
   const s=(.38+rnd())*size
   return group(i*1500/n-20,y-91*s+8*Math.sin(i),s,tree(color))
  })
  const cloud=many(16,i=>group(rnd()*1460-130,116+rnd()*170,.3+rnd(),path('M0 0L85 -5Q113 -22 149 -14Q174 -16 188 -6L280 0Z','#ffe5c438')))
  const birds=group(mx-107,my+2,.8,many(5,i=>group(-i*38,Math.sin(i)*18-i*6,.5+rnd()*.6,path('M-19 -5Q-9 -7 0 1Q10 -10 22 -10Q6 -4 0 6Q-8 -2 -19 -5',pine))))
  const water=rect(0,398,1440,126,'url(#nlLake)')+many(110,i=>rect(rnd()*1440,402+Math.floor(rnd()*94),8+rnd()*69,1+rnd()*2,'#ffeac552',2))+many(29,i=>rect(mx-90+rnd()*122,400+i*3,rnd()*90,2,cream,1))
  const bridge=rect(0,315,1440,12,pine)+many(14,i=>group(i*110,326,1,path('M-6 0H116V99H102V64C102 5 8 5 8 64V99H-6Z',pine)+rect(0,-25,3,16,pine)))+rect(0,302,1440,3,pine)
  const falls=group(270,300,1,path('M-300 116V-13L-186 -45L-40 12L49 26L130 -11L230 34L300 163Z',pine)+path('M-24 18L44 24Q27 77 73 122H-77Q-14 72 -24 18','#78bfcb')+many(14,i=>path(`M${-22+i*4} 23q${rnd()*7-4} 50 ${i*4-28} 91`,'none','#e4ffff9c',2))+many(18,i=>disk(i*10-82,113+rnd()*12,9+rnd()*10,'#b2eceacf')))
  const vessel=group(mx+25,426,.7,path('M-55 -5H53L39 12H-43Z',inky)+path('M-4 -12L-49 -12L-4 -100ZM3 -85V-13H39Z',cream)+rect(-1,-110,4,105,inky)+path('M3 -108L25 -100L3 -93Z','#e26949'))
  const snow=`<g class="nlSnow">${many(125,i=>disk(rnd()*1440,rnd()*620-90,rnd()*2.5+.5,'#ffffffad'))}</g>`
  // Snowline: sit complete cabins on the opposite shore. Walls are distinct from the ridge.
  const cabin=(x,s,side)=>group(x,389-54*s,s,`<g class="nlCabin">`+
   rect(0,0,76,55,'#713f3e')+rect(76,0,53,55,'#452f3e')+
   many(6,j=>rect(1,6+j*8,74,2,'#965546'))+
   path('M-3 1L38 -34L79 1Z','#814a40')+
   path('M38 -33h52l46 37H78Z','#8794ba',pine,3)+
   rect(86,-42,10,27,'#4a3341')+rect(83,-44,16,5,'#ebebff',2)+
   path('M-7 3L38 -36L82 3M38 -36H89L137 2','none','#fff3da',7)+
   path('M80 3H136','none','#bec7de',5)+
   rect(33,20,14,35,'#39283b')+disk(43,38,1.4,cream)+
   [9,54,86,108].map((v,j)=>rect(v-2,15,17,23,pine,2)+rect(v,17,13,18,j===side?'#536280':brass)+rect(v+5,16,2,21,'#69413e')+rect(v-1,24,15,2,'#69413e')+rect(v-4,36,21,4,'#f5e8e0',2)).join('')+
   disk(38,-9,6,cream)+path('M-15 57q22 -11 43 -5t46 0q47 -7 73 5Z','#d1d4e8')+'</g>')
  const cottages=path('M0 378Q180 315 388 356T750 353T1060 355T1440 338V404H0Z','#909cc2')+
    pines(383,.78,pine,54)+path('M0 398Q300 357 668 380T1440 368V416H0Z','#dde2ef')+
    cabin(280,.72,3)+cabin(432,1.02,2)+group(600,296,.95,tree(pine))+cabin(715,.64,1)+cabin(816,.8,2)+cabin(998,.99,0)+group(1140,275,1.14,tree(pine))
  const settlements={'晚霞港':town+tower,'松林峡':pines(401,1.5,pine,57),'云顶桥':bridge,'雪岭关':cottages,'极光湾':pines(409,.83,pine,64),'月光湖':tower}
  return `<svg class="nlSky"  aria-hidden="true" viewBox="0 0 1440 520" preserveAspectRatio="none"><defs>
   ${grad('Air',zenith,mid,glow,glow)}${grad('Lake',glow,hill,pine)}
   <radialGradient id="nlHalo"><stop stop-color="#fffad0"/><stop offset="1" stop-color="#ffd780" stop-opacity="0"/></radialGradient></defs>
   ${rect(0,0,1440,520,'url(#nlAir)')+stars+`<g transform="translate(${mx} ${my})"><g class="nlMoon">${disk(0,0,196,'url(#nlHalo)')+disk(0,0,65,'#ffedb82e')+disk(0,0,53,'#fff3c7')}</g></g>`}
   <g class="nlDrift">${cloud+birds}</g>
   ${peaks+ridge(316,37,hill)+pines(387,.58,hill,95)}
   ${settlements[name]}
   ${water+path('M0 355L346 397L500 424L0 444ZM1440 339L1115 385L903 421L1440 433Z',pine)+pines(494,.69,pine,89)}
   ${name==='松林峡'?falls:name==='月光湖'?vessel:name==='雪岭关'?snow:''}
   ${rect(0,493,1440,40,pine)+many(12,i=>group(i%2?1430-i*12:12+i*14,480-(3-i*.17)*92,3-i*.17,tree(inky)))}
   ${lamp}
   ${name==='极光湾'?path('M0 55Q250 224 701 64T1440 50Q1050 -10 760 90T0 140','#94ffe544'):''}</svg>`
 }
 function wheel(x,r){
  const y=150-r
  return group(x,y,1,disk(0,0,r,'#091327')+disk(0,0,r-2,'#b27742')+disk(0,0,r-4,'#233149')+
   `<g class="nlRim">${many(10,i=>`<g transform="rotate(${i*36})">${rect(-1.8,0,3.6,r-4,'#df9854')}</g>`)}</g>`+
   disk(0,0,r*.36,inky)+disk(0,0,r*.23,brass))
 }
 const engine=`<svg viewBox="0 0 278 150" class="nlEngine" aria-hidden="true"><defs>
 ${grad('Boiler','#152a37','#44837c','#17494e','#112837','#111927')+grad('Copper','#7d3626','#ffb44b','#a74a2c','#4b241e')+grad('Cab','#17736c','#113842')+grad('Flare','#fff9d4','#eca348')}
 </defs>
 ${path('M28 73L-160 26V114L28 83Z','#ffd77d33')}
 ${rect(23,100,251,22,inky)+rect(13,103,252,8,'#cb4a35')+rect(13,103,252,2,brass)+rect(0,113,40,6,brass)}
 ${path('M25 110L0 142H40L46 110Z','#9a3328',inky,3)+many(4,i=>path(`M${23+i*5} 115l-${18-i*4} 23`,'none',brass,2))}
 ${rect(48,21,19,45,inky)+path('M49 49L37 21H78L66 49Z','url(#nlCopper)',inky,3)+rect(35,17,45,7,inky,2)+rect(37,18,41,2,brass)}
 ${[102,150].map(x=>rect(x,33,27,43,'url(#nlCopper)',13)+rect(x-3,49,33,5,brass,2)).join('')}
 ${rect(28,55,177,48,'url(#nlBoiler)',12)+rect(23,58,19,45,inky,7)+rect(34,55,5,48,'#cd8050')+many(4,i=>rect(59+35*i,55,5,47,'url(#nlCopper)'))+rect(42,67,153,2,'#b9ecc6')}
 ${rect(14,62,20,25,'#b67337',5)+disk(16,75,12,'#ffc76f66')+disk(16,75,7,'#fff3ac')}
 ${rect(188,16,70,87,'url(#nlCab)',4)+rect(191,23,64,55,inky)+[196,226].map(x=>rect(x,26,25,48,'url(#nlFlare)',5)+rect(x+11,27,3,47,inky)+rect(x,44,25,3,inky)).join('')}
 ${path('M177 19Q181 5 194 5H254Q265 5 270 19Z',inky)+rect(178,15,91,5,'#ed9b49',2)+rect(186,78,75,3,brass)}
 ${rect(88,72,61,22,'#942f25',10)+rect(90,73,57,2,brass)+many(9,i=>disk(77+12*i,99,1.6,brass))}
 <text x="118" y="88" text-anchor="middle" font-family="Georgia" font-size="15" font-weight="bold" fill="#fff5cf">Nº 08</text>
 ${wheel(50,14)+wheel(80,14)+wheel(122,23)+wheel(170,23)+wheel(218,23)+wheel(253,11)}
 <g class="nlRod">${rect(113,124,115,7,'#f7cc8c',4)+[122,170,218].map(x=>disk(x,127,5,'#f5ca89')+disk(x,127,2,inky)).join('')}</g>
 </svg>`
 const smoke=many(6,i=>`<i style="--i:${i}"></i>`)
 return {panorama,engine,station,smoke}
})()
