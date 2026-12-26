// Original miniature landscapes, drawn in local coordinates. No external assets.
const Voyage=(()=>{
const places={
 choice:['霞光灯塔','在相似词里找准方向','#ef9b62','#ffdf96','#be6653','#863e43','#412e42'],
 chunk:['松风磨坊','补上缺失的词尾','#8bcbbd','#f8e7ac','#689c76','#32665c','#183e41'],
 parts:['溪谷石桥','将词块拼成完整单词','#88cdd9','#ffefc5','#68a3ae','#3a6e86','#1e4059'],
 letters:['浮空邮局','把字母送回正确位置','#b09fda','#ffddbb','#b77f9c','#785989','#44365e'],
 pairs:['月下双帆','让英文与释义相遇','#536cb2','#f6b59d','#805f97','#474581','#21294f'],
 sentence:['星轨列车','让散落的词重新连成句子','#243262','#d18791','#805978','#443e69','#1b2344'],
 report:['观星台','学习分析','#304f82','#f4b279','#796b84','#454a73','#1a3048'],
 ai:['发条工坊','智能学习','#2d898c','#ffd98b','#529592','#286066','#153445']
}
const art=[
'<path d="M-18 0l8-72h20L19 0" fill="#fff0c6"/><path d="M-12-56l24 8 2 14-28-9M-16-29l32 10 1 13-34-10" fill="#de5337"/><path d="M-10-74v-16H10v16" fill="#ffcb5c" stroke-width="4"/><path d="M-17-90L0-103 17-90M-18-75h36v6h-36M-4 0v-13h8V0"/><path d="M-8-83L-160-119V-62Z" stroke="none" fill="#fff5aa" opacity=".5"/>',
'<path d="M-27 0l10-59h34L27 0" fill="#ffe1a6"/><path d="M-25-58L0-86 25-58M-6 0v-16H6V0" fill="#b24e34"/><g class="sails">'+[0,90,180,270].map(a=>`<path transform="translate(0 -52) rotate(${a+30})" d="M0 0V-55H13L8-12H0" fill="#fff5c8" stroke-width="2"/>`).join('')+'</g>',
'<path d="M-86 0v-45H86V0H65a15 27 0 0 0-30 0h-8a27 36 0 0 0-54 0h-8a15 27 0 0 0-30 0Z" fill="#f0c18b"/><path d="M-90-46H90M-90-53H90" stroke-width="3"/><path d="M-60-54v-23h22v23M-65-77l16-16 16 16" fill="#b54331"/><path d="M-52-64v8" stroke="#fff3a3" stroke-width="6"/>',
'<g class="floatShip"><path d="M-9-28L-33-65a37 37 0 1 1 66 0L9-28Z" fill="#ee6849"/><path d="M-5-28Q-34-107 0-118Q34-107 5-28" fill="#ffeab0" stroke="none"/><path d="M-10-28l4 16M10-28L6-12M-10-14h20L7-2H-7Z" stroke-width="2" fill="#9b5b43"/><path d="M-21-83h42v25h-42Z M-21-83L0-67 21-83" fill="#fff6dc" stroke-width="2"/></g>',
[0,1].map(i=>`<g transform="translate(${i?36:-24} 0) scale(${i?-.62:1} ${i?.62:1})"><path d="M-36-16h71L20-2h-45Z" fill="#d96335"/><path d="M0-19V-99L-30-22Z" fill="#fff0be"/><path d="M5-78l23 53H5Z" fill="#ffb477"/></g>`).join(''),
'<path d="M-103-4h165v-24H-103Z" fill="#d44e30"/><path d="M10-25v-17h27v17M6-42h35M49-26v-16h10v16" stroke-width="4" fill="#f48547"/>'+Array.from({length:10},(_,i)=>`<path d="M${i*13-98}-23h8v10h-8Z" fill="#ffed94" stroke="none"/><circle cx="${i*16-94}" cy="-4" r="5"/>`).join('')+'<path d="M62-19L165-42V-6Z" fill="#ffd486" opacity=".7" stroke="none"/><g fill="#ffe7da" opacity=".65" stroke="none"><circle cx="48" cy="-54" r="8"/><circle cx="29" cy="-66" r="11"/><circle cx="0" cy="-77" r="15"/></g>',
'<path d="M-25 0L1-52 28 0M0 0v-50" fill="none" stroke-width="6"/><path d="M-42-39L42-95 54-68-36-27Z" fill="#f2aa49" stroke-width="4"/><path d="M38-96l15 30" stroke-width="8"/>',
'<path d="M-40 0v-58L0-92 40-58V0" fill="#eca961"/><path d="M-51-54L0-100 51-54" stroke-width="8" fill="none"/><circle cy="-50" r="22" fill="#fff6cd" stroke-width="4"/><path d="M0-66v16l12 6M-6 0v-16H6V0" stroke-width="3"/>'
]
let seq=0
function scene(k){
 const [,,sky,light,hill,mid,ink]=places[k],i=Object.keys(places).indexOf(k),id='dawn'+ ++seq
 const repeat=(n,f)=>Array.from({length:n},(_,j)=>f(j)).join('')
 return `<svg class="engraving" viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".76" stop-color="${light}"/></linearGradient></defs>
 <rect width="400" height="180" fill="url(#${id})"/>
 <circle cx="243" cy="76" r="52" fill="#ffefba" opacity=".19"/><circle cx="243" cy="76" r="39" fill="#fff2be"/>
 ${repeat(18,j=>`<path fill="#fff8d3" transform="translate(${(j*179)%400} ${(j*47)%82}) scale(${j%4?.38:1})" d="M0-5L1-1 5 0 1 1 0 5-1 1-5 0-1-1Z"/>`)}
 <path fill="#fff7da" opacity=".45" d="M77 57Q106 56 118 45T158 49L203 55ZM273 92L341 83Q358 71 369 81L400 89Z"/>
 <path fill="${hill}" d="M0 106L68 65 104 94 145 78 223 117 319 86 336 94 400 60V145H0Z"/>
 <path fill="${mid}" d="M0 71L53 93 80 90 147 121 210 130 307 119 365 95 400 89V180H0Z"/>
 <path d="M0 137Q184 124 400 132V180H0" fill="${light}" opacity=".55"/>
 ${repeat(16,j=>`<path stroke="#fff2ba" opacity=".65" d="M${200+Math.sin(j*9)*27} ${135+j*3}h${10+j}"/>`)}
 <g fill="${ink}"><path d="M0 104L118 135 187 143 0 170M400 113L359 122 340 137 254 146 400 157"/>
 ${repeat(27,j=>`<path transform="translate(${j<16?j*9:400-(j-16)*6} 137) scale(${(.3+(j*73%37)/42)*(j<16?1-j/21:1-(j-16)/14)})" d="M0-77L-12-43H-8L-19-20H-13L-23 0H23L13-20H19L8-43H12Z"/>`)}
 <g transform="translate(295 138)" stroke="${ink}" stroke-linejoin="round">${art[i]}</g>
 <path d="M0 145Q89 150 168 180H0M400 155Q328 148 259 180H400Z"/>
 <path d="M181 61q7-1 10 3 3-8 12-9-8 4-11 13ZM155 75q6-1 8 2 2-6 9-7l-8 10Z"/></g></svg>`
}
return {places,scene}
})()
