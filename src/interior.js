// Rooms are photographed from the central opening of a 16:9 viewing box.
// Reproject an oblique ray onto its floor, ceiling, side or back. People,
// blinds, and mullions live on successively shallower planes inside it.
export const interiors = /* glsl */ `
  uniform sampler2D interiorMap;

  float limb(vec2 p,vec2 a,vec2 b,float radius) {
    vec2 v=b-a;
    vec2 c=p-a-v*clamp(dot(p-a,v)/max(dot(v,v),.0001),0.,1.);
    return 1.-smoothstep(radius*.67,radius+.013,length(c));
  }
  float occupant(vec2 pos,float time,float seed) {
    float pace=.86+.37*fract(seed*18.31);
    float phase=time*pace+seed*312.3;
    float route=sin(phase*.37);
    float stepCycle=route*23.;
    float stride=cos(stepCycle)*.125;
    float moving=step(.24,fract(seed*71.));
    float paused=sin(phase*1.17)*.011;
    vec2 hips=vec2(mix(route*.31,route*1.56,moving),-.315+sin(stepCycle*2.)*.012);
    vec2 neck=hips+vec2(.02+paused,.31);
    pos.x*=1.77;
    vec2 head=pos-neck-vec2(paused,.087);
    head.y*=.78;
    float mask=1.-smoothstep(.044,.067,length(head));
    mask=max(mask,limb(pos,hips,neck,.091));
    for(int i=0;i<2;i++) {
      float signX=i==0?-1.:1.;
      vec2 foot=hips+vec2((.037+stride*moving)*signX,-.422+.05*max(0.,sin(stepCycle)*signX)*moving);
      vec2 knee=mix(hips,foot,.54)+vec2(.034*moving,0.);
      mask=max(mask,limb(pos,foot,knee,.032));
      mask=max(mask,limb(pos,knee,hips,.049));
      vec2 shoulder=neck+vec2(signX*.077,-.064);
      vec2 hand=shoulder+vec2(-signX*stride*.74*moving+paused,-.256);
      mask=max(mask,limb(pos,shoulder,hand,.031));
    }
    return mask;
  }

  vec3 room(vec2 local,vec2 ray,float seed,float footprint,float activity,float time) {
    vec2 slope=ray*vec2(1.,1.7778);
    vec2 sides=(1.-sign(slope)*local)/max(abs(slope),vec2(.001));
    float reach=min(.91,min(sides.x,sides.y));
    vec2 hit=local+slope*reach;
    vec2 uv=.5+.5*hit/(1.+reach*.89);
    float id=floor(fract(seed*29.18)*16.);
    vec2 tile=vec2(mod(id,4.),3.-floor(id*.25));
    float lod=clamp(log2(1.+footprint*137.),0.,5.4);
    float inset=.012+exp2(lod)*.002;
    vec3 inside=textureLod(interiorMap,(tile+clamp(uv,inset,1.-inset))*.25,lod).rgb;
    // The ceiling and side returns catch less bounced light near the pane.
    inside*=.59+.69*smoothstep(-.06,.87,reach);
    float silhouette=0.;
    if(activity>.01 && fract(41.717*seed)>.42) {
      silhouette=occupant(local+slope*.37,time,seed)*activity;
      if(fract(19.45*seed)>.79) silhouette=max(silhouette,occupant(local+slope*.24,time,seed+.19)*activity);
    }
    inside*=1.-.91*silhouette;
    vec2 screen=local+slope*.056;
    float blind=step(.71,fract(seed*61.47))*smoothstep(-.02,.04,screen.y-.64*sin(seed*492.54));
    float slats=smoothstep(.43,.58,sin(49.*screen.y+seed));
    inside*=1.-blind*(.13+.47*slats*(1.-smoothstep(.035,.12,footprint)));
    float frame=max(abs(local.x),abs(local.y));
    float rail=abs(fract(local.x*1.5+.5)-.5);
    float blur=clamp(footprint*.43,.008,.26);
    float bars=mix(smoothstep(.021-blur,.021+blur,rail),.958,smoothstep(.025,.19,blur));
    bars*=1.-smoothstep(.977-blur,.977+blur,frame)*min(1.,.027/blur);
    vec3 rim=vec3(.051,.077,.113)*(.61+smoothstep(.01,.025,rail)*.52);
    return mix(rim,inside,bars);
  }
`
