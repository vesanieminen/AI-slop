import {randomSeed as seeded} from './math.js'
const {cos,sin,abs,PI,floor,min,max}=Math
const TAU=2*PI, duration=30, beat=.5

// Original score. Generate a stereo buffer once with Web Audio. All cue times
// below are beats, so the music, camera cuts and line catches use one clock.
export async function makeScore() {
  const hz = 44100, frames = duration * hz;
  const music = new AudioBuffer({length:frames,sampleRate:hz,numberOfChannels:2});
  const left = music.getChannelData(0), right = music.getChannelData(1);
  const echoL = new Float32Array(frames), echoR = new Float32Array(frames);
  const random = seeded(355);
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

  // Three bars per shot. A quiet opening, two breakbeats, a half-time dive
  // and a sustained final chord. Each row gives the bass and three upper notes.
  const harmony = [
    [38,57,62,65],[34,53,57,62],[36,55,60,64],
    [38,53,57,64],[41,57,60,65],[36,55,60,64],
    [34,53,57,62],[33,52,55,60],[36,55,60,64],
    [38,53,57,62],[34,53,57,62],[36,55,60,64],
    [38,57,62,65],[34,53,57,62],[38,57,62,65]
  ];
  harmony.forEach(([root,a,c,d], bar) => {
    const b = bar * 4;
    const run = (bar >= 3 && bar <= 5) || (bar >= 9 && bar <= 11);
    const last = bar === 14;
    for (const [i,n] of [a,c,d].entries()) {
      const f = pitch(n);
      voice(b,2.88,'triangle',f,f,.049,.46,-.56 + i * .56,true);
      voice(b,2.92,'sine',f * .498,f * .498,.077,.59,.56 - i * .56);
    }
    const pattern = run ? [0,.75,1.5,2,2.75,3.5] : last ? [0] : [0,2.5];
    for (const count of pattern) {
      const f = pitch(root + (count === 2.75 ? 7 : 0));
      const decay = run ? .55 : 1.67;
      voice(b+count,decay,'sine',f,f,run ? .25 : .16,.022);
      voice(b+count,decay * .82,'triangle',f*.5,f*.5,.148,.019);
    }
    const patternNotes = [a,d,c,a+12,d,c+12,d,c];
    for (let i = 0; i < 8; i++) {
      if (!run && i % 3 !== 0 || last && i > 0) continue;
      const offbeat = i % 2 === 1;
      chime(b + i * .5,patternNotes[i] + (bar < 3 ? 12 : 0),offbeat ? .049 : .075,offbeat ? -.48 : .45);
    }
    if (run) {
      for (const k of [0,1.5,2.75]) kick(b+k,k === 0 ? 1 : .79);
      snare(b+1); snare(b+3);
      if (bar % 3 === 1) snare(b+3.75,.4);
    } else if (bar > 0 && !last) {
      if (bar !== 12) kick(b,.78);
      if (bar > 1) snare(b+2,.65);
    }
    if (bar < 2 || last) return;
    for (let step = 0; step < 16; step++) {
      if (!run && step % 2 === 1) continue;
      const accent = step % 4 === 2;
      voice(b + step * .25,accent ? .16 : .073,'noise',10600,7000,
            accent ? .1 : .04,.003,step % 2 ? .33 : -.34);
    }
  });
  // Syncopated top line, answered an octave up in the second swing.
  for (const b of [12,36]) {
    const notes = [[0,69],[1.5,72],[2,74],[3.5,76],[4,77],[5.5,74],[6.5,72],[8,67],[9,69],[10.5,72]];
    for (const [offset,n] of notes) {
      chime(b + offset,n,.104,.14,1.25);
      if (b === 36) chime(b + offset + .02,n + 12,.039,-.2,.72);
    }
  }
  for (const b of [1,5,9,13,17,21,25,29,33,37,41,45,49,53]) {
    voice(b - 1,2.75,'noise',150,340,.044,.85,sin(b)*.6);
  }
  for (const b of [12,24,36,48,56]) gust(b-3,1.52,.118,.24);
  for (const b of [0,24,49,56]) impact(b);
  for (const b of [11,23,28,31,34]) twang(b, b === 28 || b === 31 ? -.63 : .61);
  for (const b of [10,15,18,26,29.3,32,39,42,47]) gust(b-1,.88,.15,sin(b)*.63);
  chime(2,86,.092,-.46);
  chime(2.5,81,.082,.39);
  for (const b of [12,15,28.54,31.78,36,39,46.5]) {
    voice(b,.56,'noise',6000,320,.27,.005,.12,true);
    voice(b,.59,'sine',190,53,.28,.009);
  }
  for (let i = 0; i < 7; i++) chime(54 + i / 4,[62,65,69,72,74,77,81][i],.088,i/6-.5,.8);
  for (const n of [50,57,62,65,69,76]) chime(56,n,.12,.17,2.05);
  const delay = Math.round(.75 * beat * hz);
  for (const [wave,echo] of [[left,echoL],[right,echoR]]) {
    let filtered = 0;
    for (let i=0;i<frames;i++) {
      if (i>=delay) filtered += .29*(echo[i-delay]-filtered);
      echo[i] += .265*filtered;
      const fade = min(1,(frames-i)/(.8*hz));
      wave[i] = .94 * Math.tanh(1.04 * fade * (wave[i] + .265*filtered));
    }
  }
  return music;
}
