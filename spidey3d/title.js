import {ease} from './math.js'

// Letterforms are paths so the cover and end panel look the same offline.
export const type = {
  S:[65,'M62 7 L55 28 Q40 17 26 21 Q15 27 30 35 L49 45 Q67 54 63 77 Q60 108 2 96 L6 73 Q29 86 39 76 Q46 69 31 62 L13 51 Q-3 40 3 19 Q10 -9 62 7Z'],
  P:[65,'M2 1 L36 1 Q65 1 65 34 Q66 65 30 65 L25 65 L25 99 L2 99Z M25 21 L25 46 L33 46 Q43 46 43 33 Q43 21 32 21Z'],
  I:[38,'M1 1 H36 V16 L30 18 V82 L36 84 V99 H1 V84 L7 82 V18 L1 16Z'],
  D:[70,'M2 1 H28 Q69 -1 69 50 Q69 99 30 99 H2Z M25 21 V79 H31 Q46 79 46 50 Q46 21 30 21Z'],
  E:[59,'M2 1 H57 L55 22 H25 V39 H51 V59 H25 V78 H58 L56 99 H2Z'],
  R:[69,'M2 1 H35 Q64 1 64 32 Q64 51 49 58 L69 97 L44 100 L27 63 H25 V99 H2Z M25 21 V44 H31 Q42 44 42 32 Q42 21 31 21Z'],
  '-':[38,'M1 44 H37 L36 61 H0Z'],
  M:[89,'M2 99 V1 H27 L44 42 L61 1 H86 V99 H64 V45 L46 84 H41 L24 45 V99Z'],
  A:[73,'M-1 99 L24 1 H49 L74 99 H50 L46 79 H25 L21 99Z M29 61 H43 L36 24Z'],
  N:[73,'M2 1 H23 L50 54 V1 H71 V99 H50 L23 47 V99 H2Z'],
  F:[58,'M2 1 H58 L54 22 H25 V42 H51 V63 H25 V99 H2Z'],
  T:[65,'M0 1 H65 V22 H44 V99 H21 V22 H0Z'],
  H:[71,'M2 1 H25 V38 H46 V1 H69 V99 H46 V60 H25 V99 H2Z'],
  O:[74,'M37 -1 C69 -1 73 23 73 50 C73 76 69 101 37 101 C5 101 1 77 1 50 C1 21 5 -1 37 -1Z M37 20 Q24 20 24 50 Q24 79 37 79 Q50 79 50 50 Q50 20 37 20Z'],
  U:[70,'M2 1 H25 V66 Q25 80 35 80 Q45 80 45 66 V1 H68 V68 Q68 101 35 101 Q2 101 2 68Z'],
  ' ':[29,'']
};
type['3']=[67,'M4 5 Q26 -2 43 2 Q64 5 64 28 Q64 41 52 49 Q66 52 66 74 Q65 108 2 96 L5 76 Q40 85 42 70 Q43 59 16 60 V41 Q41 43 40 29 Q39 18 7 26Z']

export function titles(canvas) {
  const pen=canvas.getContext('2d')
  const W=1600, H=900
  pen.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
  pen.lineJoin=pen.lineCap='round'
  let on=false
  const glyphs={}
  for(const [letter,[,path]] of Object.entries(type)) glyphs[letter]=new Path2D(path)
  function word(letters,x,y,width,blue) {
    const size = [...letters].reduce((sum,c)=>sum+type[c][0]+6,0)-6
    pen.save()
    pen.translate(x,y)
    pen.scale(width/size,width/size)
    pen.transform(1,0,-.116,1,1,-50)
    const edge=blue?'#0c2857':'#6f0b22'
    const side=blue?'#225ec0':'#ed1838'
    const front=pen.createLinearGradient(0,0,0,103)
    front.addColorStop(0,'#fff')
    front.addColorStop(.55,blue?'#ddefff':'#fff9e8')
    front.addColorStop(.56,blue?'#90bce9':'#ffc4b2')
    front.addColorStop(1,blue?'#fafcff':'#fffbf6')
    for(const [depth,fill,stroke,lineWidth] of [
      [12,'#080b1b','#080b1b',11],[8,edge,edge,8],[5,side,edge,5],[0,front,edge,4]
    ]) {
      let at=-size/2
      for(const letter of letters) {
        const [advance]=type[letter]
        pen.save()
        pen.translate(at+depth*(.51-(at+advance/2)/size),depth)
        pen.lineWidth=lineWidth
        pen.strokeStyle=stroke
        pen.fillStyle=fill
        pen.stroke(glyphs[letter])
        pen.fill(glyphs[letter],'evenodd')
        pen.restore()
        at+=advance+6
      }
    }
    pen.restore()
  }
  return (time,poster)=>{
    const t=poster?3:time-27
    if(t<0 && !on)return
    pen.clearRect(0,0,W,H)
    on=t>=0
    if(!on) return
    const amount=ease(0,.54,t)
    const bg=pen.createLinearGradient(0,0,1060,0)
    bg.addColorStop(0,'rgba(8,7,31,.54)')
    bg.addColorStop(.63,'rgba(8,7,31,.13)')
    bg.addColorStop(1,'rgba(8,7,31,0)')
    pen.save()
    pen.globalAlpha=amount
    pen.fillStyle=bg
    pen.fillRect(0,0,W,H)
    pen.translate(poster?436:467,poster?332:422)
    pen.rotate(-.07)
    const k=1+(t>1?.097*Math.sin(24*(t-1))*Math.exp(-6*(t-1)):0)
    pen.scale(k,k)
    word('SPIDER-MAN',-900*(1-amount),-24,poster?735:796,false)
    const b=ease(.37,.91,t)
    pen.globalAlpha=b
    word('AFTER HOURS',-77+232*(1-b),98,poster?496:541,true)
    pen.globalAlpha=ease(.88,1,t)
    word('3D',poster?263:286,94,123+118*(1-pen.globalAlpha),false)
    pen.restore()
  }
}
