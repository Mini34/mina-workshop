import { playAt, duration, goal, feedPosition, ballRadius } from './aries-play.js';

// A side elevation keeps the same path playable when the workshop GLB or
// WebGL is unavailable. Everything is drawn in the same local units as Aries.
function elevation(host) {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-label','Side view of Aries collecting a ball and scoring in a basket');
  host.append(canvas);
  const c=canvas.getContext('2d');
  const box=(z,y,w,h,color)=>{
    c.fillStyle=color;
    c.fillRect(-z-w/2,y-h/2,w,h);
  };
  const circle=(z,y,r,color)=>{
    c.fillStyle=color;
    c.beginPath();c.arc(-z,y,r,0,Math.PI*2);c.fill();
  };
  const line=(a,b,color,w)=>{
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();
    c.moveTo(-a[0],a[1]);c.lineTo(-b[0],b[1]);c.stroke();
  };
  function draw(s) {
    const w=host.clientWidth*2,h=host.clientHeight*2;
    if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
    c.setTransform(1,0,0,1,0,0);
    c.fillStyle='#111c31';c.fillRect(0,0,w,h);
    const size=Math.min(w/2.55,h/1.61);
    c.translate(w*.51,h/2+.67*size);
    c.scale(size,-size);
    const z=s.robot;
    box(0,-.02,4,.04,'#42577f');
    box(feedPosition.z,.17,.066,.34,'#98abbe');
    box(feedPosition.z,.32,.15,.035,'#44608d');
    box(-1,.55,.072,1.1,'#839eb8');
    box(-.953,1.09,.036,.47,'#f2f7ff');
    for(let i=0;i<11;i++){
      const a=(i/5-1)*goal.radius;
      for(const d of [-1,1]) line([goal.z+a,goal.y],[goal.z+s.sway+a*.22+d*.031,goal.y-goal.depth-s.stretch],'#d5e9ff',.004);
    }
    box(goal.z,goal.y,.455,.032,s.light>.5?'#6fffd0':'#ff763c');
    for(const x of [-.16,.16]){
      circle(z+x,.10,.10,'#090f19');
      circle(z+x,.10,.068,'#7895b7');
      line([z+x,.10],[z+x+.058*Math.sin(s.wheel),.10+.058*Math.cos(s.wheel)],'#fff',.012);
    }
    box(z,.293,.44,.221,'#8fa4bb');
    box(z,.314,.32,.116,'#ce3934');
    c.save();c.scale(1,-1);c.font='bold .081px monospace';c.fillStyle='white';
    c.textAlign='center';c.fillText('18444',-z,-.285);c.restore();
    line([z-.185,.39],[z-.143,.70],'#c1d8ee',.027);
    line([z-.143,.70],[z+.058,.651],'#b2c3db',.017);
    line([z+.204,.456],[z+.058,.651],'#588cb7',.052);
    for(const [x,y] of [[.204,.456],[.058,.651]]){
      circle(z+x,y,.04,'#5eedab');
      line([z+x,y],[z+x+.038*Math.sin(s.roller),y+.038*Math.cos(s.roller)],'#0b4633',.012);
    }
    circle(s.z,s.y,ballRadius,'#b268ff');
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+s.spin;
      circle(s.z+.051*Math.cos(a),s.y+.051*Math.sin(a),.012,'#40257d');
    }
  }
  return {draw, dispose:()=>canvas.remove()};
}

export function showPractice(scene,still) {
  const dialog=document.querySelector('#aries-replay');
  if(dialog.open) return;
  const host=dialog.querySelector('.shot-view');
  const play=dialog.querySelector('.shot-play');
  const phase=dialog.querySelector('.shot-phase');
  const time=dialog.querySelector('.shot-time');
  const clock=dialog.querySelector('.shot-clock');
  dialog.showModal();
  const court=scene?.openCourt(host) ?? elevation(host);
  const events=new AbortController();
  const options={signal:events.signal};
  let playing=false, frame=0, last=0, elapsed=0;
  time.max=duration;
  function draw() {
    const state=playAt(elapsed);
    court.draw(state);
    time.value=elapsed;
    clock.textContent=elapsed.toFixed(1)+' / '+duration.toFixed(1)+' s';
    if(phase.textContent!==state.stage) phase.textContent=state.stage;
    phase.classList.toggle('scored',state.stage==='Scored');
  }
  function tick(now) {
    if(!playing || !dialog.open) return;
    if(last) elapsed=Math.min(duration,elapsed+(now-last)/1000);
    last=now;
    draw();
    if(elapsed>=duration) setPlaying(false);
    else frame=requestAnimationFrame(tick);
  }
  function setPlaying(value) {
    cancelAnimationFrame(frame);
    playing=value;
    if(playing) {
      if(elapsed>=duration) elapsed=0;
      last=0;
      frame=requestAnimationFrame(tick);
    }
    play.textContent=playing?'Pause':elapsed>=duration?'Replay':'Play';
    play.classList.toggle('playing',playing);
  }
  play.addEventListener('click',()=>setPlaying(!playing),options);
  time.addEventListener('input',()=>{
    elapsed=time.valueAsNumber;
    setPlaying(false);
    draw();
  },options);
  dialog.addEventListener('keydown',event=>{
    if(event.code==='Space' && !event.target.closest('button')) {
      event.preventDefault();
      if(!event.repeat) setPlaying(!playing);
    }
  },options);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) setPlaying(false);
  },options);
  const observer=new ResizeObserver(draw);
  observer.observe(host);
  dialog.addEventListener('close',()=>{
    cancelAnimationFrame(frame);
    events.abort();
    observer.disconnect();
    court.dispose();
  },{once:true});
  draw();
  setPlaying(!still);
}
