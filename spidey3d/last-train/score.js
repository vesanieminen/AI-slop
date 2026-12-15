import {impacts} from './direction.js'
import {randomSeed as seeded} from '../math.js'
const {cos,sin,abs,PI,floor,min,max}=Math
const TAU=2*PI, duration=60, beat=.5

// Original score. Generate a stereo buffer once with Web Audio. All cue times
// below are beats, so the music, camera cuts and line catches use one clock.
export async function makeScore() {
  const hz = 44100, frames = duration * hz;
  const music = new AudioBuffer({length:frames,sampleRate:hz,numberOfChannels:2});
  const left = music.getChannelData(0), right = music.getChannelData(1);
  const echoL = new Float32Array(frames), echoR = new Float32Array(frames);
  const random = seeded(9138);
  function pitch(key) { return 440 * 2 ** ((key - 69) / 12) }
  // Mix each voice straight into the two channels. This avoids scheduling a
  // large graph of silent oscillators while the cover is on screen.
  function voice(at, length, waveform, start, finish, volume, attack = .005, pan = 0, send = false) {
    const from = Math.round(at * beat * hz);
    const n = min(Math.round(length*hz), frames-from);
    const noise = waveform==='noise';
    const triangle = waveform==='triangle';
    const glide = max(1, floor(n * (noise ? .92 : .42)));
    const ratio = (finish/start)**(1/glide);
    const peak = max(1, floor(attack*hz));
    const tail = (.00005/volume)**(1/max(1,n-peak));
    const l = cos((1+pan)*PI/4), r = sin((1+pan)*PI/4);
    let phase = 0, frequency = start, env = volume;
    let a=0,b=0,c=0,x1=0,x2=0,y1=0,y2=0;
    for (let i=0;i<n;i++) {
      let sample;
      if (noise) {
        // A swept band-pass for the wind, snares and web attacks.
        if ((i&31)===0) {
          const angle = TAU*frequency/hz;
          const alpha = sin(angle)/1.68;
          a = alpha/(1+alpha);
          b = 2*cos(angle)/(1+alpha);
          c = (1-alpha)/(1+alpha);
        }
        const noiseSample = random(-1,1);
        sample = a*(noiseSample-x2) + b*y1 - c*y2;
        x2=x1; x1=noiseSample; y2=y1; y1=sample;
      } else {
        sample = triangle ? 1-4*abs(phase-.5) : sin(TAU*phase);
        phase += frequency/hz;
        if (phase>=1) phase-=1;
      }
      if (i<glide) frequency*=ratio;
      if (i>peak) env*=tail;
      sample*=i<peak ? env*i/peak : env;
      const j = from+i;
      left[j]+=sample*l;
      right[j]+=sample*r;
      if (send) { echoL[j]+=sample*l; echoR[j]+=sample*r }
    }
  }

  function kick(b, power = 1) {
    voice(b,.39,'sine',148,43,.66 * power,.003);
    voice(b,.085,'triangle',179,58,.28 * power,.002);
    voice(b,.032,'noise',2500,880,.17 * power,.002);
  }
  function snare(b, power = 1) {
    voice(b,.185,'sine',225,155,.16 * power);
    voice(b,.29,'noise',3600,1000,.37 * power,.002,-.09);
    voice(b + .026,.18,'noise',5600,2600,.17 * power,.003,.19,true);
  }
  function chime(b, key, level, pan, length = 1.15) {
    const f = pitch(key);
    voice(b,length,'triangle',f,f,level,.014,pan,true);
    voice(b,length * .85,'sine',f * 1.004,f,level * .52,.015,-pan,true);
    voice(b,length * .39,'sine',f * 2,f * 2,level * .22,.009,pan);
  }
  function gust(b, seconds, level, pan) {
    voice(b,seconds,'noise',270,3400,level,seconds * .7,pan);
    voice(b,seconds,'noise',118,470,level * 1.4,seconds * .74,-pan);
  }
  function twang(b, pan) {
    voice(b,.22,'noise',6700,380,.33,.007,pan);
    voice(b,.15,'triangle',1450,190,.11,.004,pan,true);
    voice(b+.03,.55,'sine',580,146,.115,.008,-pan,true);
  }
  function impact(b) {
    kick(b,1.08);
    voice(b,1.52,'sine',67,31,.38,.015);
    voice(b,.86,'noise',490,88,.43,.01);
    voice(b,1.14,'noise',7900,950,.2,.04,.22,true);
  }

  // Thirty bars, 120 BPM. The motif switches from a muted pluck to
  // open fifths on the chase, then drops to a heartbeat under the bridge.
  const key=[38,38,34,36,38,41,43,38,34,36,38,31,34,33,38,41,33,
    38,36,34,31,33,38,34,31,38,43,34,36,38]
  for(let i=0;i<key.length;i++){
    const at=i*4,root=key[i]
    const minor=[31,33,38,43].includes(root)
    const triad=[root,root+(minor?3:4),root+7,root+14]
    const chase=i>=17&&i<23
    const suspended=i>=23&&i<=25
    const open=i<2||suspended||i>26
    for(const [j,n] of triad.entries()){
      const f=pitch(n+12)
      const pan=(j-1.5)*.417
      voice(at,3.55,'triangle',f*.997,f,.071,.32,pan,true)
      voice(at,3.5,'sine',f*2.013,f*2.004,.052,.4,-pan,true)
      if(i>=26)voice(at,2.52,'sine',f*.5,f*.499,.086,.19,-pan,true)
    }
    const pattern=open?[0,2.5]:chase?[0,.5,1.5,2,2.5,3.5]:[0,.75,1.5,2.75,3.5]
    for(const step of pattern) {
      const f=pitch(root+(step===2.75?-5:step===1.5?7:0))
      voice(at+step,open?1.98:.545,'sine',f*.52,f*.5,.34,.021)
      voice(at+step,.49,'triangle',f*1.001,f,.125,.012,-.24)
    }
    if(!open){
      for(const b of (chase?[0,.75,1.5,2.5,3.25]:[0,1.5,2.75]))kick(at+b,b===0?.81:.59)
      for(const b of (chase?[1,3]:[2]))snare(at+b,.85)
      for(let j=0;j<16;j++){
        if(j%2&&i%3!==2&&!chase)continue
        voice(at+j*.25,j%4===2?.18:.094,'noise',11200,6333,j%2?.054:.096,.002,.44*sin(j))
      }
    }else if(!suspended&&i>0&&i!==29)kick(at,.59)
    if(i>0 && !suspended&&i<28){
      for(const [j,n] of [0,2,1,3,2,1,3,2].entries()) {
        const shift=(i%2===0&&j===5)?12:0
        chime(at+j*.5,triad[n]+24+shift,j%2===0?.047:.031,.39*sin(j*3),.65)
      }
    }
  }
  for(const at of [0,10,26,40,52,68,76,104]){
    for(const [d,n,v] of [[0,69,1],[1.5,74,1],[2,76,.7],[2.5,77,1],[4,72,1],[5,69,.7],[6.5,65,.93],[7,64,.61]]){
      const pan=sin(d+at)*.24
      chime(at+d,n,.088*v,pan,1.361)
      voice(at+d,1.08,'triangle',pitch(n-12),pitch(n-12)*.998,.054,.09,-pan,true)
    }
  }
  // Rain bed and paired rail joints, then the Doppler sweep past the platform.
  for(let i=0;i<40;i++){
    voice(i*3,3.716,'noise',6230,3720,.036,.69,sin(i)*.68)
    voice(i*3,4.027,'noise',352,221,.075,.807,-sin(i)*.76)
  }
  for(const b of [5,64,88]){
    gust(b,2.79,.179,-.41)
    voice(b,3.79,'triangle',174,108,.078,1.23,.4,true)
    voice(b+.12,3.843,'noise',229,51,.349,1.36,-.18)
  }
  for(let j=0;j<52;j++){
    const b=66+j*.5
    for(const d of [0,.121]){
      voice(b+d,.138,'noise',931,76,.109,.002,sin(j)*.25)
      voice(b+d,.147,'sine',167,64,.076,.003)
    }
  }
  for(const t of [1.907,4.74,12.37,20.18,43.72]){
    voice(2*t-.34,.38,'sine',780,2850,.059,.186,-.38,true)
    voice(2*t,.46,'sine',1717,438,.059,.005,.38,true)
  }
  for(const [i,t] of [10.36,10.54,10.91,16.9,16.944,27.345,30.176,30.46,38.95,45.017,
     48.022,49.05,50.83,51.686,52.926].entries()) twang(2*t,i%2?-.49:.49)
  for(const t of impacts){
    const b=2*t
    const pan=.48*sin(6.11*t)
    gust(b-.43,.255,.184,pan)
    voice(b,.29,'sine',161,46,.46,.003)
    voice(b,.26,'noise',2424,79,.45,.002,pan)
    voice(b,.83,'noise',412,119,.19,.012,-pan,true)
  }
  for(const t of [3,10.2,19,22.17,27.46,31.8,34.536,44.615,51.92,57])impact(t*2)
  for(const t of [2.4,8.64,13.97,15.38,23.59,26.24,29.03,33.25,39.77,44,45.83,48.95,51.27,54.1])
    gust(t*2-.55,1.147,.219,sin(t)*.55)
  for(const t of [46.1,47.26,48.497,49.57,50.58]){
    voice(t*2,.594,'sine',81,47,.448,.009)
    voice(t*2+.32,.334,'sine',101,58,.273,.011)
  }
  for(const [i,n] of [57,62,69,74,76,77,81].entries())chime(114+.256*i,n,.137,i*.214-.64,2.064)
  for(const n of [50,57,62,65,69,76])chime(116,n,.149,.01,2.18)
  const delay=Math.round(.75*beat*hz)
  for(const [wave,echo] of [[left,echoL],[right,echoR]]){
    let low=0
    for(let i=0;i<frames;i++){
      if(i>=delay)low+=.26*(echo[i-delay]-low)
      echo[i]+=.285*low
      const fade=min(1,(frames-i)/(.84*hz))
      wave[i]=.94*Math.tanh(fade*1.17*(wave[i]+.292*low))
    }
  }
  return music
}
