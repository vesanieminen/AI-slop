import {clamp} from '../math.js'
import {makeFilm} from './film.js'
import {makeScore} from './score.js'
import {titles} from './title.js'

const {floor}=Math
const canvas=document.getElementById('film')
const credits=titles(document.getElementById('lettering'))
const framesPerSecond=60, duration=60
let film, limit=1280, spare=0
let quality='auto',speed=1
let displayWidth=canvas.clientWidth
function draw(t,live=running) {
  if(!film) return
  const pixels=displayWidth*window.devicePixelRatio
  const cap=quality==='cinema'?1920:quality==='lite'?720:limit
  const width=16*Math.ceil(clamp(pixels,480,live?cap:1920)/16)
  film(t,poster,width,live,quality)
  credits(t,poster)
}
function measure() {
  if(quality!=='auto')return
  const now=performance.now()
  if(!timedFrames) sampleStart=now
  const samples=++timedFrames-1
  if(samples<1) return
  const ms=(now-sampleStart)/samples
  if(samples<24 && ms<85 && (samples<3 || ms<39)) return
  timedFrames=0
  // Back off immediately after a stall. Raise the budget more slowly to
  // avoid resizing the drawing buffer repeatedly around the threshold.
  if(ms>21.5) {
    const factor=clamp(Math.sqrt(17/ms),.39,.86)
    limit=Math.max(480,Math.floor(canvas.width*factor/16)*16)
    spare=0
  } else if(ms<17.7 && limit<1920 && ++spare===4) {
    limit=Math.min(1920,limit+128)
    spare=0
  }
}
function fallback() {
  pause()
  byId('loader').hidden=true
  byId('stage').hidden=true
  document.querySelector('nav').hidden=true
  byId('fallback').hidden=false
}
window.addEventListener('resize',()=>{
  displayWidth=canvas.clientWidth
  if(!running) draw(position)
})
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  pause()
})
canvas.addEventListener('webglcontextrestored',()=>draw(position))

// Player controls. Web Audio is the master clock, including after a seek.
// Use continuous time for playback, and 60 steps per second for frame advance.
const byId = id => document.getElementById(id);
const playButton = byId('play'), begin = byId('begin'), seek = byId('seek');
const heading = begin.querySelector('span');
const audioReady = new Promise(resolve=>setTimeout(resolve,1)).then(makeScore).catch(() => null);
let audio, outputGain, source, score, startClock, waitingForAudio = false;
let position = 0, running = false, poster = true, muted = false, frameId, idle;
let sampleStart, timedFrames = 0;
function clock() { return audio ? audio.currentTime : performance.now() / 1000 }
function show(t) {
  position = clamp(t,0,duration);
  draw(position);
  seek.value = position;
  byId('time').value = (position>=60?'1:00':'0:' + String(floor(position)).padStart(2,'0')) + ' / 1:00';
}
function controls() {
  byId('playIcon').setAttribute('d', running ? 'M8 5v14M16 5v14' : 'M7 5L18 12L7 19Z');
  byId('playIcon').setAttribute('fill',running ? 'none' : 'currentColor');
  playButton.setAttribute('aria-label',running ? 'Pause' : 'Play');
  begin.hidden = !poster;
  heading.textContent = waitingForAudio ? 'Starting…' : muted ? 'Play' : 'Play with sound';
  byId('volume').setAttribute('aria-label',muted ? 'Unmute' : 'Mute');
  byId('waves').setAttribute('d',muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14');
}
function wake() {
  document.body.classList.remove('quiet');
  clearTimeout(idle);
  if (running) idle = setTimeout(() => document.body.classList.add('quiet'), 1450);
}
function silence() {
  if (source) {
    source.stop();
    source.disconnect();
    source = null;
  }
}
function pause() {
  if (running) position = clamp((clock() - startClock)*speed,0,duration);
  running = false;
  if (!poster) show(position);
  waitingForAudio = false;
  cancelAnimationFrame(frameId);
  silence();
  controls();
  wake();
}
function tick() {
  if (!running) return;
  measure();
  show((clock() - startClock)*speed);
  if (position === duration) pause();
  else frameId = requestAnimationFrame(tick);
}
function sync() {
  silence();
  const when = clock() + .022;
  startClock = when - position/speed;
  if (audio && score && position < duration) {
    source = audio.createBufferSource();
    source.buffer = score;
    source.playbackRate.value=speed;
    source.connect(outputGain);
    source.start(when,position);
  }
}
// On the first play the driver can still be building shaders for the
// moving camera. Let it finish that frame before starting the audio clock.
let warmed=false
async function warmUp(){
  if(warmed)return
  const gl=canvas.getContext('webgl2')
  const start=performance.now()
  draw(position,true)
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!fence)return
  gl.flush()
  while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
    await new Promise(resolve=>requestAnimationFrame(resolve))
    if(!waitingForAudio||performance.now()-start>5000)break
  }
  gl.deleteSync(fence)
  if(quality==='auto'&&performance.now()-start>350)limit=640
  warmed=true
}
async function play() {
  if (!film || running || waitingForAudio) return;
  waitingForAudio = true;
  controls();
  try {
    if (!audio) {
      audio = new AudioContext();
      outputGain = audio.createGain();
      outputGain.gain.value = muted ? 0 : 1;
      outputGain.connect(audio.destination);
    }
    await audio.resume();
    score = await audioReady;
  } catch {
    audio = null;
  }
  if (!waitingForAudio) return;
  poster = false;
  if (position >= duration) position = 0;
  await warmUp();
  if (!waitingForAudio) return;
  waitingForAudio = false;
  running = true;
  timedFrames = 0;
  if (!audio || !score) {
    muted = true;
    byId('volume').disabled = true;
    byId('volume').title = 'Audio unavailable in this browser';
  }
  controls();
  wake();
  sync();
  frameId = requestAnimationFrame(tick);
}
function toggle() {
  if (running || waitingForAudio) pause();
  else play();
}
function jump(t) {
  poster = false;
  show(t);
  if (running) sync();
  controls();
  wake();
}
function mute() {
  muted = !muted;
  if (outputGain) outputGain.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, .009);
  controls();
  wake();
}
function pace() {
  speed=speed===1?.5:speed===.5?.25:1
  byId('rate').textContent=speed+'×'
  if(running)sync()
  wake()
}
function detail() {
  quality=quality==='auto'?'cinema':quality==='cinema'?'lite':'auto'
  byId('quality').textContent={auto:'Auto',cinema:'Cinema',lite:'Lite'}[quality]
  wake()
}
byId('rate').addEventListener('click',pace)
byId('quality').addEventListener('click',detail)
function fullscreen() {
  if (!document.fullscreenEnabled) return;
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen();
}
begin.addEventListener('click', play);
canvas.addEventListener('click', toggle);
playButton.addEventListener('click', toggle);
byId('restart').addEventListener('click', () => { jump(0); play() });
byId('volume').addEventListener('click',mute);
byId('full').addEventListener('click',fullscreen);
byId('full').hidden = !document.fullscreenEnabled;
seek.addEventListener('input', () => jump(Number(seek.value)));
document.addEventListener('pointermove',wake);
document.addEventListener('pointerdown',wake);
document.addEventListener('visibilitychange', () => { if (document.hidden && running) pause() });
document.addEventListener('keydown', e => {
  if (!film || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Space' && e.target.matches('button:focus-visible')) return;
  switch (e.code) {
    case 'Space': toggle(); break;
    case 'KeyQ': detail(); break;
    case 'KeyS': pace(); break;
    case 'KeyR': jump(0); play(); break;
    case 'KeyM': mute(); break;
    case 'KeyF': fullscreen(); break;
    case 'ArrowRight': jump(position + (running ? 1 : 1/framesPerSecond)); break;
    case 'ArrowLeft': jump(position - (running ? 1 : 1/framesPerSecond)); break;
    default: return;
  }
  e.preventDefault();
});
byId('source').href = location.href.split('#')[0];
if (import.meta.env.DEV) byId('source').hidden = true;
async function init(){
  try {
    film=await makeFilm(canvas)
    draw(0)
    byId('loader').hidden=true
    document.querySelector('nav').hidden=false
    controls()
  } catch(error) {
    console.error(error)
    fallback()
  }
}
init()
