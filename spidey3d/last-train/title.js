import {type as letters} from '../title.js'
import {ease} from '../math.js'

const glyph={...letters,L:[57,'M2 1 H25 V77 H56 V99 H2Z']}
function logo(pen,text,width,spacing,stops){
  const size=Array.from(text).reduce((a,c)=>a+glyph[c][0]+spacing,-spacing)
  pen.save()
  pen.scale(width/size,width/size)
  pen.transform(1,0,-.116,1,1,-50)
  const front=pen.createLinearGradient(0,0,0,103)
  stops.forEach(([at,col])=>front.addColorStop(at,col))
  for(const [depth,fill,stroke,weight] of [
    [11,'#090a16','#090a16',12],[8,'#74152d','#2e1023',8],[4,'#ff3141','#ab1133',6],
    [0,front,'#3b0a1a',4],[-1,front,'#ffffff90',1]
  ]) {
    let at=-size/2
    for(const letter of text){
      const [advance,d]=glyph[letter]
      const path=new Path2D(d)
      pen.save()
      pen.translate(at+depth*(.51-(at+advance/2)/size),depth)
      pen.lineWidth=weight
      pen.strokeStyle=stroke
      pen.fillStyle=fill
      pen.stroke(path)
      pen.fill(path,'evenodd')
      pen.restore()
      at+=advance+spacing
    }
  }
  pen.restore()
}

export function titles(canvas){
  const c=canvas.getContext('2d')
  c.setTransform(canvas.width/1600,0,0,canvas.height/900,0,0)
  c.lineJoin=c.lineCap='round'
  let on=false
  return (time,poster)=>{
    const t=poster?3:time-57.491
    if(t<0&&!on)return
    c.clearRect(0,0,1600,900)
    on=t>=0
    if(!on)return
    const u=ease(.01,.601,t)
    c.save()
    c.globalAlpha=u
    const bg=c.createLinearGradient(0,0,985,0)
    bg.addColorStop(0,'rgba(3,5,21,.864)')
    bg.addColorStop(.49,'rgba(7,8,26,.601)')
    bg.addColorStop(1,'rgba(3,5,21,0)')
    c.fillStyle=bg
    c.fillRect(0,0,1600,900)
    c.translate(poster?424:447,poster?332:395)
    c.rotate(-.061)
    c.save()
    c.translate(-859*(1-u),-48)
    logo(c,'SPIDER-MAN',698,6,[[0,'#fff'],[.46,'#fff6ee'],[.47,'#ffa57c'],[1,'#fff5ee']])
    c.restore()
    const reveal=ease(.261,.826,t)
    c.globalAlpha=reveal
    c.translate(504*(1-reveal),75)
    c.fillStyle='#ffae22'
    c.beginPath()
    c.arc(-251,2,45,0,Math.PI*2)
    c.fill()
    c.fillStyle='#160f20'
    c.font='900 62px Arial, sans-serif'
    c.textAlign='center'
    c.fillText('Q',-251,23)
    c.translate(59,0)
    logo(c,'LAST TRAIN',481,12,[[0,'#fffef1'],[.34,'#ffcc42'],[1,'#ff7b32']])
    c.restore()
  }
}
