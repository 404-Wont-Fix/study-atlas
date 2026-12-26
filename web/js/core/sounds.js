// Traditional British ELT 44. Each row links one sound to its own recording.
const phonemes=`iː ii see 嘴角向两侧拉，舌前部抬高，声音保持一拍。
ɪ i sit 口腔放松，比长音更开、更短，不要拖长。
e e bed 下巴略降，舌尖靠下齿，嘴角轻展。
æ ae cat 张口比/e/大，舌前部压低，声音不要滑动。
ʌ uh cup 双唇放松，舌身居中偏低，短促发声。
ɑː aa car 张大嘴，舌头平放偏后，保持长音。
ɒ o dog 舌后部压低，嘴唇略圆，声音短。
ɔː oo door 嘴唇圆而不紧，舌后部稍抬，保持长音。
ʊ u book 双唇微圆，舌头放松，不要拉长。
uː uu food 双唇向前收圆，舌身抬高，声音平稳延长。
ɜː er bird 唇形自然，舌身居中，保持长音，不卷舌。
ə schwa about 下巴放松，舌头不使劲，在弱读音节轻轻带过。
eɪ ay day 从/e/向/ɪ/滑，嘴慢慢合小，一拍完成。
aɪ ai my 先大开口，再向/ɪ/滑，舌前部抬起。
ɔɪ oi boy 从圆唇的/ɔ/滑向/ɪ/，嘴角舒展。
əʊ oh go 从中性唇形开始，滑向/ʊ/时收圆双唇。
aʊ ow now 先张大口，向/ʊ/滑动，末尾嘴唇收圆。
ɪə ear ear 从松短的/ɪ/向中央的/ə/滑，不加卷舌。
eə air air 从较开的前元音滑向/ə/。现代英音也常读成一个长元音。
ʊə ure cure 从微圆唇的/ʊ/向/ə/滑。传统音，现代英音常并入/ɔː/。
p p pen 双唇闭住再突然松开，送气，不附加元音。
b b bag 像/p/一样先闭唇，放开时带声，送气较弱。
t t tea 舌尖抵上齿龈，短暂堵气后弹开。
d d dog 舌尖贴上齿龈再放开，带声，不加尾音。
k k cat 舌后部顶住软腭，迅速放气。
ɡ g go 舌后部先封住气流再放开，带声。
f f fish 上齿轻触下唇，留缝持续吹气。
v v van 上齿轻碰下唇，让气流摩擦并带声。
θ th thin 舌尖轻放上下齿间，向外送气，不要咬紧。
ð dh6 this 舌尖靠上下齿之间，轻吹并带声。
s s see 舌尖靠近上齿龈，气流从窄缝通过，嘴不圆。
z z zoo 保持/s/舌位，让喉部轻振。
ʃ sh ship 舌前部略向后收，嘴唇微圆，持续送气。
ʒ zh vision 保持/ʃ/的位置，送气时带声。
h h he 口腔准备好下一个元音，轻呼气，不刮喉咙。
tʃ ch chair 先堵气，接着放开成/ʃ/，一次完成。
dʒ dj job 先堵气再摩擦放开，动作连贯并带声。
m m my 双唇合拢，声音从鼻腔出来。
n n no 舌尖贴上齿龈，声音从鼻腔出来。
ŋ ng sing 后舌贴软腭，鼻腔共鸣，末尾不加/ɡ/。
l l leg 舌尖碰上齿龈，让气流从舌两侧通过。
r r red 舌尖略向后抬，别碰上腭，直接滑向元音。
w w we 双唇先收圆再迅速打开，别咬下唇。
j y yes 舌前部靠近硬腭，迅速滑向后面的元音。`.split('\n').map((row,i)=>{
 const [symbol,file,word,tip]=row.split(' ')
 return {symbol,file,word,tip,group:i<12?'单元音':i<20?'双元音':/[ptkfθsʃh]/.test(symbol)?'清辅音':'浊辅音'}
})
const alphabet=`eɪ æ apple 从半开口滑向微笑口形
biː b bag 双唇先闭合再发长音
siː k cat 先送出细气流，也可在city中读/s/
diː d dog 舌尖先轻抵上齿龈
iː e egg 嘴角展开，保持长音
ef f fish 末尾上齿轻触下唇
dʒiː ɡ go 名称起音有摩擦，giant中也读/dʒ/
eɪtʃ h hat 先读A，再以短促的/tʃ/收尾
aɪ ɪ it 张口后滑向短音，不要读成E
dʒeɪ dʒ job 先堵气再摩擦，接A的名称音
keɪ k key 抬起舌后部，放气后接A
el l leg 末尾舌尖轻贴齿龈，不加元音
em m my 以闭唇鼻音结束
en n no 末尾舌尖抵上齿龈，双唇分开
əʊ ɒ hot 嘴唇从放松滑到收圆
piː p pen 双唇放开时送气
kjuː kw queen 由/k/滑向/juː/，例词中qu合读/kw/
ɑː r red 英式名称音张口拉长，末尾不卷舌
es s sun 末尾持续送气，喉咙不振动
tiː t tea 舌尖弹开后发长音
juː ʌ cup 从/j/滑到圆唇长音
viː v van 上齿轻碰下唇，发声后接长音
ˈdʌbəljuː w we 分成三拍，第一拍重
eks ks box 末尾/k/和/s/连起来
waɪ j yes 圆唇起音，接I的名称音
zed z zoo 英式读法，末尾用/d/收住`.split('\n').map((r,i)=>{
 const [symbol,sound,word,tip]=r.split(' ')
 return {letter:String.fromCharCode(65+i),symbol,sound,word,tip,file:'letter'+i}
})
const lexicon={}
function defineWord(word,ipa,syllables,parts,pos,guide){
 lexicon[word.toLowerCase()]={ipa,syllables,pos,guide,parts:parts.split(' ').map(p=>p.split(':'))}
}
for(const line of `student ˈstjuː.dənt stu·dent s:s t:t u:j+uː d:d e:ə n:n t:t 名词 s后直接接t。第一节重读，第二节的e弱读。
teacher ˈtiː.tʃə tea·cher t:t ea:iː ch:tʃ er:ə 名词 ea合读长音，ch只发一个塞擦音，末尾er轻读。
desk desk desk d:d e:e s:s k:k 名词 s和k连续送出，尾部不加元音。
drink drɪŋk drink d:d r:r i:ɪ n:ŋ k:k 动词 n在k前舌根抬起，连到/k/。
cup kʌp cup c:k u:ʌ p:p 名词 中间短元音，末尾闭唇。
name neɪm name n:n a:eɪ m:m e:- 名词 末尾e不单独发音，a读名称音。比较cake。
cake keɪk cake c:k a:eɪ k:k e:- 名词 a与词尾e相隔一个辅音，试着比较name。
school skuːl school s:s ch:k oo:uː l:l 名词 ch在这里读/k/，oo拉长，l收尾。
book bʊk book b:b oo:ʊ k:k 名词 oo在这里读短音，比较food。
food fuːd food f:f oo:uː d:d 名词 上齿先碰下唇，oo拉长。
good ɡʊd good g:ɡ oo:ʊ d:d 形容词 oo短而放松，比较book。
cat kæt cat c:k a:æ t:t 名词 a要张大嘴，末尾不加元音。
bag bæɡ bag b:b a:æ g:ɡ 名词 从双唇发力，张口发短元音。
pen pen pen p:p e:e n:n 名词 双唇爆破后接短元音，末尾鼻音。
dog dɒɡ dog d:d o:ɒ g:ɡ 名词 短圆唇元音接舌根音。
bus bʌs bus b:b u:ʌ s:s 名词 短促元音接清辅音。
box bɒks box b:b o:ɒ x:k+s 名词 一个x连续发两个辅音。
you juː you y:j ou:uː 代词 从/j/滑入长元音。
your jɔː your y:j our:ɔː 限定词 这里示范英式强读。
we wiː we w:w e:iː 代词 先收圆再展开。
my maɪ my m:m y:aɪ 限定词 闭唇鼻音后接双元音。
go ɡəʊ go g:ɡ o:əʊ 动词 开口后收圆。
home həʊm home h:h o:əʊ m:m e:- 名词 词尾e不发音，o读双元音。
like laɪk like l:l i:aɪ k:k e:- 动词 词尾e不发音，i读名称音。
eat iːt eat ea:iː t:t 动词 ea合读一个长元音。
friend frend friend f:f r:r ie:e n:n d:d 名词 ie在这里例外读/e/。
she ʃiː she sh:ʃ e:iː 代词 sh合读，不拆成两个音。
he hiː he h:h e:iː 代词 轻轻呼气接长音。
they ðeɪ they th:ð ey:eɪ 代词 th带声，ey读双元音。
it ɪt it i:ɪ t:t 代词 注意短音。
I aɪ I I:aɪ 代词 整个单词只读一个双元音。
big bɪɡ big b:b i:ɪ g:ɡ 形容词 i短而松，词尾带声。
small smɔːl small s:s m:m a:ɔː ll:l 形容词 ll只读一个音。
today təˈdeɪ to·day t:t o:ə d:d ay:eɪ 副词 前轻后重，ay连读。
water ˈwɔː.tə wa·ter w:w a:ɔː t:t er:ə 名词 首节重读，er在英式读法中弱读。
ship ʃɪp ship sh:ʃ i:ɪ p:p 名词 对照sheep，注意短音。
sheep ʃiːp sheep sh:ʃ ee:iː p:p 名词 ee合读长音，比较ship。
thin θɪn thin th:θ i:ɪ n:n 形容词 th轻轻送气，不振动。
this ðɪs this th:ð i:ɪ s:s 限定词 th起音时带声。
know nəʊ know k:- n:n ow:əʊ 动词 词首kn的k不发音。
watch wɒtʃ watch w:w a:ɒ tch:tʃ 名词 三个字母tch合读一个音。`.split('\n')){const [w,a,b,...t]=line.split(' ');defineWord(w,a,b,t.slice(0,-2).join(' '),...t.slice(-2))}
function lesson(w){
 const base=lexicon[w.word.toLowerCase()]||{}
 const src=w.info||{},out={...base}
 for(const k of ['pos','ipa','guide','syllables','translation','variants'])if(typeof src[k]==='string'&&src[k].trim())out[k]=src[k]
 if(src.parts!=null)out.parts=src.parts
 const seg=out.parts
 if(!Array.isArray(seg)||!seg.length||!seg.every(p=>Array.isArray(p)&&p.length===2&&typeof p[0]==='string'&&p[0].length&&typeof p[1]==='string'&&(p[1]==='-'||p[1].split('+').every(k=>phonemes.some(x=>x.symbol===k))))||
 seg.map(p=>p[0]).join('').toLowerCase()!==w.word.toLowerCase()||seg.map(p=>p[1]).join('').replace(/[+-]/g,'')!==(out.ipa||'').replace(/[ˈˌ.\/ ]/g,''))delete out.parts
 return out
}
