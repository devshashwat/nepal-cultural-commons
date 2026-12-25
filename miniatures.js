// Original study models. A single merged mesh per scene keeps orbiting inexpensive.
import * as T from './assets/three/three.js'
const {sin,cos,PI,pow} = Math
const tau = 2*PI
const make = (n,f) => Array.from({length:n},(_,i)=>f(i))
const stone = ['#ae9881','#c4af93','#d5ba91','#b59179']
const brick = ['#b05739','#be6341','#a64b32','#c37250','#9c4e38']
const wood = '#542d26', dark = '#362524', ochre = '#e8ab44', gold = '#f8cc62'
const red = '#c83929', ivory = '#f5daa3', teal = '#237c76'
const green = ['#467c54','#689545','#3b674a','#91ac4b','#6c9049','#a6ae51']
const point = (x,y,z) => new T.Vector3(x,y,z)
const ring = (x,y,z,r,a) => [x+r*cos(a),y,z+r*sin(a)]
function miniature(name) {
  let seed = 12391
  const rand = () => (seed=Math.imul(16807,seed)>>>0)/4294967296
  const pick = (a) => a[Math.floor(rand()*a.length)]
  const pos=[], colors=[], palette=new Map()
  const color = (c) => {
    if (!palette.has(c)) palette.set(c,new T.Color(c).toArray())
    return palette.get(c)
  }
  function tri(a,b,c,shade) {
    pos.push(...a,...b,...c)
    const rgb = color(shade)
    colors.push(...rgb,...rgb,...rgb)
  }
  function quad(a,b,c,d,s) { tri(a,b,c,s);tri(c,d,a,s) }
  function join(a,b,s) {
    for (let i=0;i<a.length;i++) {
      const j=(i+1)%a.length
      quad(a[i],b[i],b[j],a[j],typeof s==='function'?s(i):s)
    }
  }
  function slab(x,y,z,w,d,h,c,w2=w,d2=d) {
    const edges = (u,v,Y)=>[[x-u/2,Y,z-v/2],[x+u/2,Y,z-v/2],[x+u/2,Y,z+v/2],[x-u/2,Y,z+v/2]]
    const a=edges(w,d,y),b=edges(w2,d2,y+h)
    join(a,b,c);quad(...a,c);quad(...b.reverse(),c)
  }
  function post(x,y,z,r,h,c,top=r,n=10) {
    const bottom=make(n,i=>ring(x,y,z,r,i*tau/n))
    const cap=make(n,i=>ring(x,y+h,z,top,i*tau/n))
    join(bottom,cap,c)
    for (let i=0;i<n;i++) tri([x,y+h,z],cap[(i+1)%n],cap[i],c)
  }
  function beam(a,b,r,c,end=r,sides=5) {
    const v=point(...b).sub(point(...a)).normalize()
    const u=point(1,0,0)
    if(Math.abs(v.x)>.8) u.set(0,0,1)
    u.cross(v).normalize()
    const w=v.clone().cross(u)
    const section=(at,size)=>make(sides,i=>point(...at)
      .addScaledVector(u,size*cos(i*tau/sides)).addScaledVector(w,size*sin(i*tau/sides)).toArray())
    join(section(a,r),section(b,end),c)
  }
  const stoneMesh = new T.IcosahedronGeometry(1,0)
  function lump(x,y,z,w,h,d,s) {
    const p=stoneMesh.attributes.position
    const theta=rand()*tau
    for (let i=0;i<p.count;i++) {
      pos.push(x+w*(p.getX(i)*cos(theta)-p.getZ(i)*sin(theta)),y+h*p.getY(i),z+d*(p.getZ(i)*cos(theta)+p.getX(i)*sin(theta)))
      colors.push(...color(s))
    }
  }
  function tree(x,y,z,h,autumn=false) {
    const tones=autumn?['#efa637','#ed7d32','#ffc253','#d75022','#d98928']:green
    post(x,y,z,.05*h,h*.76,'#674733',h*.022,6)
    for(let i=0;i<7;i++) {
      const size=h*(.15+.087*rand()), a=i*2.4
      const apex=[x+cos(a)*h*.23,y+h*(.54+i*.05),z+sin(a)*h*.23]
      beam([x,y+h*.28,z],apex,h*.023,'#624232',.012)
      lump(...apex,size,.9*size,size,pick(tones))
    }
    lump(x,y+.91*h,z,h*.27,h*.23,h*.28,pick(tones))
  }
  function pine(x,y,z,h) {
    post(x,y,z,.043*h,h*.77,wood,.028*h,6)
    const tones=rand()>.5?['#17453c','#23604c','#50815b']:['#25483b','#346749','#517948']
    for(let i=0;i<3;i++) post(x,y+h*(.2+i*.206),z,h*(.235-i*.04),h*.45,tones[i],.006,8)
  }
  function person(x,y,z,h,c) {
    for (const i of [-1,1]) post(x+i*h*.09,y,z,h*.059,h*.4,dark,h*.07,5)
    post(x,y+h*.29,z,h*.23,h*.42,c,h*.14,7)
    lump(x,y+h*.84,z,h*.145,h*.15,h*.15,'#c77c4e')
    lump(x,y+h*.93,z,h*.163,h*.105,h*.16,dark)
  }
  function base(plaza) {
    const n=43, edge=make(n,i=>[i*tau/n,4.8+rand()*.41])
    const rim=(r,y,jitter=0)=>edge.map(([a,radius])=>ring(0,y+rand()*jitter,0,r*radius,a))
    const low=rim(.72,-1.24,.39), mid=rim(.94,-.71,.26), top=rim(1,-.19),surface=rim(.98,0)
    join(low,mid,()=>pick(['#725540','#836449','#9c714b']))
    join(mid,top,()=>pick(['#ba8c64','#95674d','#ad7854']))
    join(top,surface,()=>pick(green))
    surface.forEach((pt,i)=>{
      tri([0,0,0],surface[(i+1)%n],pt,'#93a353')
      const [x,,z]=pt
      if (z>3&&Math.abs(x)<2.1 && name!=='grove') return
      const m=.16+rand()*.28
      lump(x*.95,.035,z*.95,m,m*.72,m,rand()<.3?pick(stone):pick(green))
      if(rand()>.71) pine(x*.89,0,z*.89,.88+rand()*1.25)
      if(i%4===1) tree(x*.84,0,z*.84,1.05+1.22*rand(),i%3===0)
    })
    if (plaza) {
      post(0,-.03,0,4.18,.078,'#d5976c',4.18,40)
      for(let i=0;i<150;i++) {
        const x=rand()*8-4,z=rand()*8-4
        if(x*x+z*z<15) slab(x,.048,z,.31,.15,.004,rand()<.5?'#be805c':'#e2a675')
      }
    }
    for(let i=0;i<80;i++) {
      const [x,y,z]=ring(0,.04,0,4.22+rand()*.62,i*2.4)
      if(z<3||Math.abs(x)>1) lump(x,y,z,.115,rand()*.18,.11,pick(green))
    }
  }
  function facade(x,y,z,w,h) {
    slab(x,y,z,w,.075,h,dark)
    for(let i=-2;i<=2;i++) slab(x+w*i*.204,y,z+.046,.027,.05,h,wood)
    for(let j=0;j<2;j++) slab(x,y+j*h,z+.03,w*1.23,.12,.07,'#562d21')
    for(const i of [-1,1]) slab(x+w*i*.185,y+.08,z+.041,w*.174,.01,h*.58,ochre)
  }
  function eaves(x,y,z,w,h,s,ratio=.34,shingles=true) {
    const count=Math.ceil(w*5)
    const at=(side,t,v)=> {
      const radius=w*.5*(1-v*(1-ratio)), a=side*PI/2
      return [x+radius*(cos(a)*t+sin(a)),y+h*v+.089*w*pow(Math.abs(t),6)*.28*(1-v),z+radius*(cos(a)-sin(a)*t)]
    }
    for (let k=0;k<4;k++) {
      for(let j=0;j<count;j++) {
        const t=j*2/count-1, t2=t+2/count
        const p=at(k,t,0),q=at(k,t2,0),u=at(k,t,1),v=at(k,t2,1)
        quad(p,q,v,u,shingles?pick(s):s)
        const down = ([x,y,z])=>[x,y-.085,z]
        quad(p,down(p),down(q),q,wood)
        tri(down(p),[x,y-.085,z],down(q),wood)
        if (shingles) beam(p,u,.018,'#91442e',.011,4)
        if (shingles && j%2===0) {
          const [X,Y,Z]=p
          post(X,Y-.146,Z,.009,.135,wood,.009,4)
          post(X,Y-.17,Z,.03,.04,ochre,.013,6)
        }
      }
      const p=at(k,-1,0), u=at(k,-1,1)
      beam(p,u,.052,shingles?'#e59948':'#756453',.04)
      post(...p,.05,.145,ochre,.004,6)
    }
    slab(x,y+h-.045,z,w*ratio,w*ratio,.05,wood)
  }
  function house(x,z,h,w) {
    slab(x,.045,z,w,w,h,pick(brick))
    for(let i=0;i<2;i++) {
      slab(x,.04+i*h*.5,z,w*1.04,w*1.04,.06,wood)
      for(const k of [-1,1]) facade(x+w*.225*k,.16+i*h*.5,z+w*.5,w*.27,h*.31)
    }
    eaves(x,h+.06,z,w*1.36,.35,'#734336',.2,false)
  }
  function temple() {
    base(true)
    house(-2.94,-1.78,1.25,1.12)
    house(2.5,-2.57,1.69,1.15)
    for(const i of [-1,1]) {
      tree(i*3.73,.04,.39,2.05,i<0)
      tree(i*2.84,.04,2.6,1.07,i>0)
    }
    // Five diminishing plinths, broad stair and paired guardian silhouettes.
    for(let i=0;i<5;i++) {
      const s=5.28-i*.545, y=.06+i*.42
      slab(0,y,0,s,s,.375,pick(brick),s-.08,s-.08)
      slab(0,y+.35,0,s+.065,s+.065,.07,'#deb389')
      for(let j=0;j<21;j++)
        slab((rand()-.5)*(s-.16),y+.065+Math.floor(rand()*3)*.087,s/2-.006,.156,.02,.06,pick(brick))
      for (let j=0;j<5;j++) slab(0,y+.084*j,3.57-(i*5+j)*.092,1.14,.29,.084,pick(stone))
      for(const u of [-1,1]) {
        const x=u*.73,z=3.28-i*.46
        slab(x,y,z,.37,.4,.43,'#91715d')
        slab(x,y+.415,z,.42,.46,.06,'#d9bb91')
        lump(x,y+.65,z,.175,.218,.19,'#74665c')
        lump(x,y+.81,z+.06,.131,.14,.138,'#857468')
        if(i===1) beam([x,y+.8,z+.14],[x,y+.52,z+.24],.055,'#756459',.028)
        if(i>1) for(const v of [-1,1])post(x+v*.085,y+.85,z+.065,.052,.13,'#7c6f5e',.01,5)
      }
    }
    let y=2.16
    for(let i=0;i<5;i++) {
      const w=4.32-i*.772,h=i===0?.99:.48-i*.028
      const b=w*.53,rh=.33+w*.081
      slab(0,y,0,b,b,h,i===0?'#a1462c':'#83402e')
      slab(0,y,0,b+.18,b+.18,.074,wood)
      for(let k=0;k<4;k++) {
        const a=k*PI/2
        for (let j=-3;j<=3;j++) {
          const t=j/3
          const pt=(r,H)=>[r*(sin(a)+t*cos(a)),y+H,r*(cos(a)-t*sin(a))]
          const [x,,z]=pt(b*.55,0)
          post(x,y,z,.044,h,wood,.048,6)
          post(x,y+.055,z,.068,.07,ochre,.05,6)
          beam(pt(b*.52,h*.34),pt(w*.454,h-.055),.043,wood)
        }
      }
      if (i===0) {
        facade(0,y+.01,b*.51,.79,.87)
        for(const u of [-1,1]) slab(.49*u,y,b*.52,.048,.06,.92,ochre)
      }
      slab(0,y+h-.16,0,b+.32,b+.32,.084,dark)
      slab(0,y+h-.09,0,b+.36,b+.36,.035,ochre)
      y+=h
      eaves(0,y,0,w,rh,['#ad4d34','#d47840','#bb5c37','#c26334','#a64e2b'],i<4?.43:.26)
      y+=rh
    }
    post(0,y,0,.19,.35,gold,.057)
    for(const i of [0,1,2])post(0,y+.34+i*.087,0,.102-i*.02,.063,ochre,.06)
    post(0,y+.59,0,.054,.23,gold,0)
    for(const [x,z] of [[-.6,3.86],[.25,3.94],[.45,3.8],[2.5,2.9],[-2.6,2.8],[-1.9,3.1]])
      person(x,.06,z,.34+rand()*.12,pick([red,ivory,teal,ochre]))
  }

  function grove() {
    base(false)
    for(let i=0;i<35;i++) {
      const z=rand()*8-4,x=rand()*1.5-.75
      slab(x,.006,z,.45+rand()*.6,.49,.017,pick(stone))
    }
    for(const side of [-1,1]) {
      for(let j=0;j<15;j++) {
        const x=(j*.19+1.13)*side,z=.39-.07*x*x
        const h=1.48+rand()*.28
        post(x,.002,z,.099,h,pick(['#864c30','#995b3f','#73412c','#ab6238']),.09,7)
        post(x,h,z,.088,.14,'#c59460',0,7)
      }
      post(side*1.04,0,.38,.143,2.15,wood,.14)
      for(let i=0;i<2;i++)
        beam([side*.94,.35+i*.76,.51],[side*3.91,.35+i*.76,-.52],.065,wood)
      tree(side*2.55,.012,-1.47,side>0?4.31:3.12,side<0)
      tree(side*3,.02,1.72,1.83)
      for(let i=0;i<3;i++)
        for(let j=0;j<6-i;j++)slab(side*(1.35+.43*j),.026+.175*i,1.04,.423,.45,.17,pick(brick))
    }
    beam([-1.24,1.86,.38],[1.24,1.86,.38],.11,wood)
    tree(-.8,0,-2.73,3.77)
    for(let i=0;i<4;i++)person(rand()*1.42-.71,.026,rand()*2+1,.52,pick([ochre,ivory,teal]))
  }
  function hills() {
    base(false)
    const n=16
    // Triangulated ridges with an uneven snow line, fading into lower foothills.
    function peak(x,z,r,h) {
      let prev
      const ridges=make(n,i=>[i*tau/n,.76+rand()*.41,.31+.35*rand()])
      for(let l=0;l<7;l++) {
        const pts=ridges.map(([a,v,k])=>{
          const j=l===6?1:l===4?k:l<4?l/4*k:k+.165
          return ring(x+j*.53,.015+h*j,z-j*.4,r*v*(1-j),a+(l%2===0?.038:-.052))
        })
        if(prev)join(prev,pts,()=>pick(l>4?['#fffcf6','#ececf8','#bad5ed','#f5f7ff']:l>1?['#706c66','#746159','#7b8384','#4d5864','#99a1a0']:green))
        prev=pts
      }
    }
    peak(-2.29,-.84,2.06,3.97)
    peak(1.92,-1.61,1.83,4.22)
    peak(-.13,-.21,2.69,6.24)
    for(let i=0;i<25;i++){
      const x=(rand()-.5)*6.1
      pine(x,.03,1.9+rand()*.66,.4+rand())
    }
    for(let i=0;i<5;i++) {
      const x=i*.81-1.61,z=3.76-.21*x*x
      slab(x,.02,z,.34,.49,.4,'#ccab84')
      slab(x,.41,z,.48,.61,.24,i%2?teal:red,.01,.61)
    }
  }
  function stupa() {
    base(true)
    for(let i=0;i<3;i++){
      const d=5.8-i*.85
      slab(0,.05+i*.34,0,d,d,.34,'#f4ddb1')
      slab(0,.334+i*.34,0,d+.072,d+.072,.06,'#bb8350')
    }
    post(0,1.06,0,2,.3,'#ebc571',2,36)
    for (let i=0;i<12;i++) {
      const a=PI*i/24,b=a+PI/24
      post(0,1.36+1.7*sin(a),0,2*cos(a),1.7*(sin(b)-sin(a)),'#fff0cf',2*cos(b),40)
    }
    slab(0,2.88,0,1.28,1.28,1.12,ochre)
    for(const x of [-.65,.65]) for(const z of [-.29,.29]) {
      lump(x,3.39,z,.038,.104,.236,'#fff6dc')
      lump(x*1.048,3.4,z,.038,.08,.082,'#192133')
      for(let i=-2;i<2;i++)beam([x,3.57-i*i*.027,z+i*.114],[x,3.57-(i+1)*(i+1)*.027,z+(i+1)*.114],.018,'#262439')
    }
    for (const z of [-.65,.65]) {
      for(const x of [-.29,.29]) {
        lump(x,3.39,z,.236,.104,.038,'#fff6dc')
        lump(x,3.4,z*1.048,.082,.08,.038,'#192133')
        for(let i=-2;i<2;i++)beam([x+i*.114,3.57-i*i*.027,z],[x+(i+1)*.114,3.57-(i+1)*(i+1)*.027,z],.018,'#262439')
      }
      beam([0,3.38,z],[.048,3.19,z],.029,red)
    }
    slab(0,3.84,0,1.52,1.52,.18,red)
    for(let i=0;i<13;i++){
      const w=1.34-i*.085
      slab(0,4+i*.158,0,w,w,.075,'#9f572c')
      slab(0,4.075+i*.158,0,w+.06,w+.06,.096,gold,w-.066,w-.066)
    }
    post(0,6.05,0,.39,.12,ochre,.38,15)
    post(0,6.17,0,.42,.26,gold,.1,15)
    post(0,6.43,0,.09,.42,ochre,.008)
    const flags=['#347693',ivory,red,'#3c8651',ochre]
    for (let i=0;i<12;i++) {
      const a=(i+.5)*tau/12
      const at=t=>ring(0,6.08-6*t-.49*sin(t*PI),0,.38+3.93*t,a)
      for(let k=0;k<24;k++){
        const p=at(k/24), q=at((k+1)/24)
        beam(p,q,.007,wood,.007,3)
        const bottom=([x,y,z])=>[x-.14,y-.156,z+.052+rand()*.06]
        quad(p,q,bottom(q),bottom(p),flags[k%5])
      }
    }
    for(let i=0;i<13;i++)person(...ring(0,.06,0,3.7,rand()*tau),.46,pick(flags))
  }
  function radio() {
    // Table receiver, timber cabinet with brass trim, dial, grille and two knobs.
    const casework = ['#7a3922','#a25028','#75361d','#9b4925']
    slab(0,-.34,0,7.8,3.35,.41,wood,7.49,3.06)
    slab(0,.07,0,7.49,3.06,.14,ochre)
    for(let i=0;i<16;i++) slab(0,.21+i*.23,0,7.5,3.05,.231,pick(casework))
    slab(0,3.89,0,7.51,3.06,.14,'#bc6c36',7.34,2.94)
    slab(0,4.03,0,7.34,2.94,.13,'#944425')
    slab(0,.35,1.52,7.04,.1,3.38,ochre)
    slab(0,.413,1.565,6.93,.09,3.26,dark)
    slab(0,1.46,1.61,6.81,.046,2.13,'#bf864e')
    for(let i=0;i<57;i++)slab(i*.118-3.3,1.47,1.646,.036,.037,2.1,wood)
    for(let i=0;i<9;i++)slab(0,1.46+i*.244,1.68,6.78,.091,.081,'#efbc70')
    slab(0,.58,1.61,4.62,.04,.65,'#91b196')
    for(let i=0;i<43;i++)slab(i*.105-2.18,.95,1.67,.023,.05,i%5===0?.24:.113,wood)
    for(let i=0;i<3;i++)slab(0,.64+i*.085,1.672,4.43,.053,.026,teal)
    slab(.46,.59,1.71,.045,.04,.62,red)
    for (const i of [-1,1]) {
      const x=i*2.87
      beam([x,.91,1.58],[x,.91,1.75],.43,ochre,.41,24)
      beam([x,.91,1.749],[x,.91,1.99],.364,'#2e211e',.32,24)
      lump(x,.91,2,.29,.29,.054,ochre)
      slab(x,1.05,2.04,.045,.05,.15,dark)
      slab(i*1.31,4.155,0,.24,.45,.49,dark)
    }
    slab(0,4.56,0,2.84,.48,.22,wood)
    beam([-2.83,4.08,-.34],[-3.56,5.92,-.42],.063,'#9b9280',.03)
  }
  // Place studies in the community reader. These deliberately show a regional
  // landscape or a method of recording history, never a community "type".
  function dwelling(x,y,z,w,h,slate=false) {
    const plaster=pick(['#f6d69e','#f1bd77','#fcdfa8','#e0b279'])
    slab(x,y,z,w,w*.73,h,plaster)
    const front=z+w*.365
    slab(x,y,front+.01,w,.035,.17,'#a4492b')
    slab(x,y,front+.04,w*.24,.08,h*.77,wood)
    slab(x,y,front+.085,w*.18,.02,h*.67,dark)
    for(const k of [-1,1]) {
      slab(x+k*w*.31,y+.39*h,front+.028,w*.185,.05,h*.3,teal)
      slab(x+k*w*.31,y+.48*h,front+.065,w*.125,.025,h*.19,dark)
      slab(x+k*w*.31,y+.68*h,front+.048,w*.25,.066,.045,wood)
    }
    const top=y+h
    slab(x,top,z,w*1.12,w*.88,.085,wood)
    if (slate) {
      slab(x,top+.08,z,w*1.08,w*.85,.08,'#787c79')
      for(let i=0;i<14;i++)slab(x+(i-6.5)*w/13,top+.024,front+.07,.04,.12,.048,ochre)
      return
    }
    const s=pick([['#903a29','#ac4d32','#cf5e34'],['#405357','#546465','#667570']])
    for(let k=0;k<14;k++) {
      const u=x+(k-6.5)*w*.085
      for(const j of [-1,1]) {
        const a=[u,top+.5*w*.6,z],b=[u,top+.074,z+j*w*.47]
        quad(a,b,[b[0]+w*.086,b[1],b[2]],[a[0]+w*.086,a[1],a[2]],pick(s))
        beam(a,b,.014,wood)
      }
    }
    beam([x-.58*w,top+w*.3,z],[x+w*.62,top+w*.3,z],.046,wood)
  }
  function terrace() {
    base(false)
    const crops=['#efd46e','#9faf3e','#bbc743','#8aaa46','#90ac45','#6a953d','#4e8042']
    for(let k=0;k<7;k++){
      const front=3.64-k*.95, w=3.15+1.02*sin(k*.58)-.07*k,h=.2+k*.4
      for(let j=0;j<26;j++){
        const curve=t=>[t*w,h,front-.44*t*t+.25*sin(t*5+k*.54)]
        const a=curve(j/13-1), b=curve((j+1)/13-1)
        const below=p=>[p[0],-.015,p[2]], back=p=>[p[0]*.94,h,Math.max(-3.74,p[2]-1.59)]
        quad(a,b,below(b),below(a),pick(['#ba8350','#976344','#af7647']))
        quad(a,b,back(b),back(a),crops[k])
        beam(a,b,.048,'#e9c76e')
        for(let n=0;n<3 && k<5;n++){
          const x=a[0]+rand()*.17,z=a[2]-.2-n*.21
          if(Math.abs(x-.27*sin(k))>.25)beam([x,h,z],[x+.02,h+.07+.16*rand(),z],.019,k<2?'#f2cf51':'#739631')
        }
        if(!j || j===25){
          const u=j?b:a,v=back(u)
          quad(u,v,below(v),below(u),'#89563b')
        }
        if(k===6)quad(back(a),back(b),below(back(b)),below(back(a)),'#825230')
      }
      if(k<6)for(let j=0;j<4;j++)slab(.21*sin(k),h+j*.1,front-.16-j*.21,.41,.235,.1,pick(stone))
    }
    dwelling(-.76,2.6,-2.68,1.49,.95)
    dwelling(1.13,2.6,-2.72,1.47,.77)
    pine(-2.27,2.58,-2.7,1.97)
    tree(2.32,2.38,-2.23,1.56,true)
    for(const i of [-1,1]) {
      pine(i*3.56,1.25,.22,1.68)
      tree(i*2.59,.55,2.19,1.47)
    }
    person(-.92,.6,2.24,.48,red)
    person(.82,1.81,-.64,.47,teal)
  }
  function riverside() {
    base(false)
    // The shallow water is built from ribbons of triangles on the same mesh.
    for(let i=0;i<38;i++) {
      const edge=(n,v)=>[(n-19)*.22,.073,.81+.45*sin(n*.14)+v]
      const p=edge(i,0),q=edge(i+1,0)
      for(let j=0;j<6;j++) {
        const v=j*.36-.78
        quad(edge(i,v),edge(i+1,v),edge(i+1,v+.37),edge(i,v+.37),j===0||j===5?'#dcb873':pick(['#319aa4','#3ba4a6','#429e9e','#368d94']))
      }
      if(i%2===0)beam([p[0],.095,p[2]],[q[0]+.09,.095,q[2]],.012,'#c5edda')
    }
    for(let i=0;i<7;i++){
      const x=-2.5+i*.85
      for(let j=0;j<4;j++){
        const z=2.23+.35*j-.12*x
        if(x*x+z*z>15.5)continue
        slab(x,.02,z,.835,.32,.069,pick(['#aabb49','#b4c442','#f2c355']))
        for(let k=0;k<6;k++)post(x+rand()*.74-.37,.076,z+rand()*.12,.025,.2*rand(),ochre,.006,4)
      }
    }
    for (const [x,z,w] of [[-2,-1.43,1.58],[.03,-2.06,1.36],[1.93,-1.21,1.6]])dwelling(x,.03,z,w,.99)
    for(const i of [-1,1])tree(i*2.13,.06,-2.84,2.8)
    tree(.93,.04,-.55,1.48,true)
    for(let n=0;n<3;n++) {
      const x=-3.52+n*.24
      post(x,.05,-.44,.04,2.2,'#546a31',.022)
      for(let i=0;i<6;i++)lump(x+.15*cos(i),1.32+rand()*1.28,-.44+.18*sin(i),.23,.58,.24,pick(green))
    }
    for(let i=0;i<3;i++)slab(2.94,.08+i*.054,1.05-i*.24,.76,.26,.066,wood)
    for(let i=-10;i<=10;i++){
      const x=i*.112-.6,z=1.22-i*.01,y=.11+i*i*.0024,d=.5-i*i*.004
      slab(x,y,z,.118,d,.093,wood)
      for(const k of [-1,1])slab(x,y+.075,z+k*d/2,.118,.035,.085,'#ab562a')
    }
    person(-.12,.19,1.16,.56,red)
    beam([-.19,.61,1.12],[.21,.07,1.66],.024,dark)
    person(-1.09,.06,-.49,.56,teal)
    for(let i=0;i<12;i++)lump(rand()*1.3-1.04,.08,-.83+rand()*.37,.128,.1,.13,pick(stone))
  }
  function highpass(){
    base(false)
    // A ridge behind the flat roofs of a high valley settlement.
    for(let i=-3;i<=3;i++){
      const h=2.56+(3-Math.abs(i))*.6+rand()*.97,x=i*.95,z=-2.75+.16*i*i
      const pts=(u,y)=>make(8,n=>ring(x,y,z,u*(.83+rand()*.33),tau*n/8))
      const a=pts(1.37,0),b=pts(.47,h*.68),c=pts(.078,h)
      join(a,b,()=>pick(['#876855','#977665','#b29176','#946c57']))
      join(b,c,()=>pick(['#fff3da','#d8e2e2','#f2eada']))
    }
    for(let j=0;j<3;j++) for(let i=0;i<3;i++){
      if(j===2&&i===1) continue
      const x=(i-1)*1.54+j*.08,z=j*1.37-.99,y=1.38-j*.58
      slab(x,.04,z,1.53,1.47,y,'#ac8260')
      dwelling(x,y,z,1.15+rand()*.22,.87+rand()*.4,true)
    }
    for(let i=0;i<12;i++)slab(.12,.02+i*.071,3.08-i*.168,.78,.19,.088,pick(stone))
    for(let i of [-1,1]) {
      post(i*1.46,.22,2.39,.026,2.2,wood)
      pine(i*2.8,.03,1.44,1.45)
    }
    const flag=i=>[-1.46+i*.1825,2.28-.46*sin(i*PI/16),2.39]
    for(let i=0;i<16;i++){
      const p=flag(i),q=flag(i+1),down=a=>[a[0],a[1]-.217,a[2]+.063]
      beam(p,q,.012,wood)
      quad(p,q,down(q),down(p),['#22577b',ivory,red,teal,ochre][i%5])
    }
    person(.73,.052,2.82,.51,red)
  }
  function ledger() {
    const cloth=['#8f281e','#226960','#9f4c31','#b47721']
    slab(.02,-.62,.08,6.92,5.05,.62,'#552f21')
    slab(.02,-.06,.08,7.14,5.22,.12,'#8c4728')
    for(let i=0;i<16;i++)slab(.03,.07,-2.37+.32*i,7.05,.312,.02,pick(['#b8663b','#a0512d','#ac5e34']))
    for(let i=0;i<3;i++){
      const x=-1.92+i*.055,z=-1.29+i*.044,y=.11+i*.38
      slab(x,y,z,2.42,1.64,.061,cloth[i])
      slab(x+.06,y+.06,z,2.28,1.54,.254,'#f3d89e')
      slab(x,y+.31,z,2.42,1.64,.058,cloth[i])
      slab(x-1.14,y,z,.16,1.62,.36,cloth[i])
      for(let j=0;j<4;j++)slab(x-1.16,y+.01,z-.68+j*.412,.14,.05,.36,gold)
    }
    slab(-1.73,1.243,-1.202,1.11,.59,.02,gold)
    slab(-1.73,1.263,-1.202,1.06,.54,.01,cloth[2])
    slab(.02,.095,1,4.77,2.45,.083,teal)
    for(const side of [-1,1]){
      const curve=(x,z,h=0)=>[x*side,.24+.23*sin(1.32*x)+h,z]
      for(let i=0;i<22;i++) {
        const a=i*.1,b=a+.101
        quad(curve(a,-.13),curve(b,-.13),curve(b,2.07),curve(a,2.07),'#fce7ba')
        quad(curve(a,2.07),curve(b,2.07),[b*side,.18,2.07],[a*side,.18,2.07],'#cba573')
        for(let j=0;j<10;j++){
          if(i<2 || i>19 || rand()<.13)continue
          const z=.2+j*.16
          quad(curve(a,z,.014),curve(b,z,.014),curve(b,z+.034,.014),curve(a,z+.034,.014),j?wood:red)
        }
      }
    }
    slab(-.24,.51,1.81,.105,.94,.022,red)
    post(2.32,.11,-1.15,.41,.6,'#124e53',.27)
    post(2.32,.68,-1.15,.36,.1,gold)
    post(2.32,.78,-1.15,.26,.05,dark)
    beam([2.32,.76,-1.15],[2.74,2.86,-1.72],.065,wood)
    beam([2.41,1.23,-1.27],[2.74,2.86,-1.72],.24,'#fee8b4',.016)
  }
  function ballot() {
    // A stylised polling desk. The slip and seals carry no party marks.
    slab(0,-.55,0,7.25,5.63,.52,'#652e19')
    for(let i=0;i<18;i++)slab(0,-.05,(i-8.5)*.321,7.32,.31,.13,pick(['#925436','#9d5432','#b3653e']))
    const blue='#264d68', lid='#387291', paper='#ffefd1'
    slab(-.42,.1,-.06,3.83,3.03,3.26,'#e8dfc9',4.2,3.33)
    slab(-.42,3.29,-.06,4.39,3.54,.19,blue)
    slab(-.42,3.48,-.06,4.27,3.43,.17,lid)
    slab(-.42,3.65,-.06,4.04,3.22,.09,blue)
    slab(-.42,3.74,-.06,3.78,2.97,.035,lid)
    slab(-.42,3.776,-.06,2.12,.21,.025,dark)
    for(const i of [-1,1]){
      const x=i*1.38-.42
      slab(x,3.07,1.67,.45,.21,.49,blue)
      slab(x,3.18,1.795,.29,.04,.11,ochre)
      post(x,2.71,1.86,.027,.53,red)
      slab(x,2.67,1.85,.096,.07,.18,red)
      for(let j=0;j<2;j++)slab(-.42+2.1*i,2.58,j-.42,.14,.18,.29,blue)
      beam([-.42+2.1*i,2.69,-.39],[-.42+2.1*i,2.69,.62],.072,blue)
    }
    slab(-.42,1.06,1.59,1.75,.055,1.22,paper)
    for (const k of [-1,1]) {
      beam([-.42,.72*k*.54+1.65,1.627],[-.42+.66*k,1.65+.72*k*.54,1.627],.026,blue)
      beam([-.42,1.65-.72*k*.54,1.627],[-.42+.66*k,1.65-.72*k*.54,1.627],.026,blue)
      beam([-.42+.66*k,1.26,1.627],[-.42+.66*k,2.04,1.627],.026,blue)
      beam([-.42+.66*k,2.04,1.627],[-.42,1.61,1.627],.026,blue)
    }
    quad([-1.26,3.79,-.04],[.42,3.79,-.04],[.72,5.29,-.47],[-.96,5.29,-.47],paper)
    quad([-1.26,3.79,-.042],[.42,3.79,-.042],[.63,5.12,-.62],[-1.05,5.12,-.62],'#dfc59c')
    for(let i=0;i<8;i++)slab(2.54,.09+i*.047,.87,1.46,1.91,.046,i%2?paper:'#ddb884')
    for(let j=0;j<5;j++){
      slab(2.11,.466,.31+j*.3,.154,.146,.009,lid)
      slab(2.74,.466,.31+j*.3,.74,.049,.009,wood)
    }
    post(2.57,.12,-1.47,.41,.57,blue)
    post(2.57,.68,-1.47,.31,.23,wood)
    post(2.57,.91,-1.47,.28,.17,red)
  }
  const scenes={ballot,temple,grove,hills,stupa,radio,terrace,riverside,highpass,ledger}
  scenes[name]()
  stoneMesh.dispose()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  return geo
}

const frames = {
  ballot:[2.09,9.74,.32,.44],
  terrace:[1.35,10.8,.24,.46], riverside:[.97,10.65,-.17,.51], highpass:[1.85,10.8,.27,.37], ledger:[.66,9.16,-.26,.69],
  temple:[3.2,10.8,.34,.30], grove:[1.26,10.9,.32,.42],
  stupa:[2.25,10.8,-.36,.32], hills:[1.96,10.8,.24,.34], radio:[2.55,9.34,.43,.26],
}
export function studio(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
  const light=new T.DirectionalLight('#fff1d4',2.46)
  light.position.set(-6,12,8)
  light.shadow.mapSize.set(1024,1024)
  Object.assign(light.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:.1,far:40})
  light.shadow.normalBias=.019
  light.shadow.bias=-.00028
  light.castShadow=true
  const rim=new T.DirectionalLight('#ffdf9c',1.23)
  rim.position.set(4,6,-6)
  scene.add(light,new T.HemisphereLight('#fff9ea','#ecc1ac',1.63),rim)
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const mesh=new T.Mesh(undefined,material)
  mesh.castShadow=mesh.receiveShadow=true
  scene.add(mesh)
  let previous
  function draw(key,angle=0,tilt=0,scale=1) {
    if (key!==previous) {
      mesh.geometry.dispose()
      mesh.geometry=miniature(key)
      renderer.shadowMap.needsUpdate=true
      previous=key
    }
    const [y,size,start,h]=frames[key]
    const a=start+angle,b=h+tilt
    const px=Math.min(1440,Math.ceil(canvas.clientWidth*Math.min(2,devicePixelRatio)))
    if(px!==canvas.width) renderer.setSize(px,px,false)
    camera.position.set(sin(a)*cos(b)*22,y+sin(b)*22,cos(a)*cos(b)*22)
    camera.lookAt(0,y,0)
    camera.zoom=scale*2/size
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
  }
  function dispose(){
    mesh.geometry.dispose()
    material.dispose()
    light.shadow.dispose()
    renderer.dispose()
  }
  return {draw,dispose}
}
