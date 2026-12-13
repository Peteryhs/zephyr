// Independently written from the rebuild specification. Display RGB pipeline.
export const VERT=`
attribute vec2 aPosition;
void main(){gl_Position=vec4(aPosition,0.0,1.0);}
`;
export const UNIFORM_NAMES=['uRes','uDet','uTime','uSceneOffset','uAlpha','uC0','uC1','uC2','uC3','uGlowPos','uGlowCol','uGlow','uGlowSize','uDensity','uWarp','uGrain','uDrift','uPrecip','uShaft','uFog','uMilk','uDeck','uPuff','uNight','uHaze','uSquash','uTint','uRays','uRayLook','uHalo','uHaloLook','uLut','uLutAmt','uTexV','uCirA','uCirB','uSun','uPolar','uAureole','uWhiten','uPurple','uCrep','uLit','uTintHi','uFloorZ','uFloorH','uDogs','uCorona','uAurora'];
const skyNoise=`float hash(vec2 p){vec3 v=fract(vec3(p.x,p.y,p.x)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p),q=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(hash(i),hash(i+vec2(1,0)),q.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),q.x),q.y);
}
mat2 turn(float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c);}
float field(vec2 p){
  float total=0.0,amplitude=.52;
  for(int i=0;i<4;i++){total+=amplitude*noise(p);p=mat2(.8,.6,-.6,.8)*p*1.9;amplitude*=.5;}
  return total;
}
`;
// Each curtain has two values that depend only on the column, and two
// that depend only on the row. Share the equations with the direct path.
const curtainFields=`
vec2 curtainColumn(float X,float fk,float t){
  return vec2(field(vec2(2.0*X+4.0*fk,.008*t)),noise(vec2(14.0*X,fk)));
}
vec2 curtainRow(float y,float fk,float t){
  return vec2(field(vec2(.9*y+3.0*fk,.010*t+fk)),field(vec2(1.5*y-.04*t+5.0*fk,.010*t+2.0*fk)));
}
`;
export const CURTAIN_FRAG=`
precision highp float;
uniform vec2 uRes;
uniform float uTime;
${skyNoise}
${curtainFields}
void main(){
  float fk=floor(gl_FragCoord.y);
  float X=(gl_FragCoord.x/uRes.x)*uRes.x/uRes.y;
  float y=gl_FragCoord.x/uRes.y;
  gl_FragColor=vec4(curtainColumn(X,fk,uTime),curtainRow(y,fk,uTime));
}
`;
export const FRAG=`
precision highp float;
uniform vec2 uRes;
uniform float uDet,uTime,uAlpha;
uniform vec2 uSceneOffset;
uniform vec3 uC0,uC1,uC2,uC3;
uniform vec2 uGlowPos;
uniform vec3 uGlowCol;
uniform float uGlow,uGlowSize,uDensity,uWarp,uGrain;
uniform vec2 uDrift;
uniform vec3 uPrecip,uShaft;
uniform float uFog;
uniform vec3 uMilk;
uniform float uDeck,uPuff,uNight,uHaze,uSquash;
uniform float uAurora;
uniform vec3 uTint;
uniform float uRays;
uniform vec2 uRayLook;
uniform float uHalo;
uniform vec3 uHaloLook;
uniform sampler2D uLut;
uniform float uLutAmt,uTexV;
uniform vec4 uCirA,uCirB;
uniform vec3 uSun;
uniform float uPolar;
uniform vec2 uAureole;
uniform float uWhiten;
uniform vec3 uPurple;
uniform vec2 uCrep;
uniform vec3 uLit,uTintHi,uFloorZ,uFloorH,uDogs,uCorona;
const float PI=3.141592653589793;
float sat(float v){return clamp(v,0.0,1.0);}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 screenRGB(vec3 c,vec3 contribution){return c+contribution*(1.0-c);}
${skyNoise}
${curtainFields}
#ifdef ZF_CURTAIN_CACHE
uniform highp sampler2D uCurtains;
#endif
vec3 spectral(float x){
  x=sat(x);
  if(x<.25)return mix(vec3(1,.35,.22),vec3(1,.62,.25),x*4.0);
  if(x<.5)return mix(vec3(1,.62,.25),vec3(1,.92,.55),(x-.25)*4.0);
  if(x<.75)return mix(vec3(1,.92,.55),vec3(1,1,.98),(x-.5)*4.0);
  return mix(vec3(1,1,.98),vec3(.82,.90,1),(x-.75)*4.0);
}
vec3 dogLobe(vec2 p,float side,float separation,float angularUnit,float tail){
  float x=side*p.x-separation,inner=1.6*angularUnit,outer=max(tail,1.5*angularUnit);
  float sx=x<0.0?inner:outer,sy=2.4*angularUnit;
  float envelope=exp(-.5*x*x/(sx*sx)-.5*p.y*p.y/(sy*sy));
  return envelope*spectral((x+inner)/(inner+1.6*outer));
}
void main(){
  vec2 pixel=gl_FragCoord.xy,uv=pixel/uRes,P=(pixel-.5*uRes)/uDet,K=uRes/uDet;
  float t=uTime+uSceneOffset.x;
  vec2 A=P-.018*t*uDrift;
  vec2 q=vec2(field(A+t*vec2(.010,.006)),field(A+vec2(5.2,1.3)-t*vec2(.007,.009)));
  vec2 r=vec2(field(1.4*A+1.1*uWarp*q+vec2(1.7,9.2)+t*vec2(.0035,-.0025)),field(1.4*A+1.1*uWarp*q+vec2(8.3,2.8)-t*vec2(.0025,.0035)));
  float f=mix(field(1.1*A+.8*uWarp*r),.5,.35);
  float g=sat(uv.y+(f-.5)*(.18+.6*uDensity)*(.88+.3*uv.y));
  float gm=pow(g,uSquash);
  vec3 c=mix(uC3,uC2,smoothstep(0.0,.45,gm));
  c=mix(c,uC1,smoothstep(.32,.78,gm));
  c=mix(c,uC0,smoothstep(.62,1.0,gm));

  float sky=1.0-smoothstep(.47,.78,f);
  float angle=0.0;
  if(uPolar!=0.0||uAureole.x!=0.0||uLit.y!=0.0){
    float a1=radians(uSun.z+(112.5*(uv.y-.10)-uSun.z)*K.y),a2=radians(uSun.z);
    float az=radians((uv.x-uSun.x)*K.x*112.5);
    float cosine=clamp(sin(a1)*sin(a2)+cos(a1)*cos(a2)*cos(az),-1.0,1.0);
    angle=degrees(acos(cosine));
    float purity=(1.0-cosine*cosine)/(1.0+cosine*cosine),pol=purity*uPolar*sky;
    c=max(vec3(0),mix(c,vec3(lum(c))+(c-lum(c))*1.25,pol))*(1.0-.45*pol);
    float broad=cosine>=0.0?cosine*cosine:0.0;
    float aureole=uAureole.x*(.35*broad+.65*exp(-angle/max(1.0,uAureole.y)))*sky;
    vec3 illum=mix(vec3(1),uGlowCol,.5);
    c=mix(c,illum*lum(c),.7*aureole);
    c=screenRGB(c,.55*aureole*illum);
  }else{
    c=max(vec3(0),c);
  }

  vec2 G=(uv-uSun.xy)*K;
  float alt=112.5*(uv.y-.10);
  if(uPurple.x>.001||uCrep.x>.001){
    float sigma=max(uPurple.z,1.0),dx=112.5*G.x,dy=alt-uPurple.y;
    float lobe=exp(-.5*(dx*dx/(2.56*sigma*sigma)+dy*dy/(sigma*sigma)))*smoothstep(-2.0,6.0,alt);
    float dist=max(length(G),.0001);vec2 direction=G/dist;
    float n=.7*noise(direction*uCrep.y+vec2(3.1,8.7)+.004*t)+.3*noise(direction*uCrep.y*2.1+vec2(6.4,1.9)-.003*t);
    float shadow=uCrep.x*smoothstep(.58,.82,n)*exp(-1.6*dist)*sky;
    c=screenRGB(c,vec3(.64,.25,.60)*uPurple.x*lobe*sky*(1.0-shadow));
    c=mix(c,c*vec3(.80,.86,.94),.6*shadow*(1.0-smoothstep(5.0,60.0,alt)));
  }

  c*=1.0+(f-.5)*(.05+.13*min(uDensity,1.7)+.7*uDeck)*(.85+.45*uv.y)*uTexV;
  c*=mix(vec3(1),uTint,smoothstep(.47,.78,f));
  if(uLit.x!=0.0||uLit.y!=0.0){
    float thick=smoothstep(.58,.80,f);
    float thin=smoothstep(.47,.60,f)*(1.0-smoothstep(.60,.74,f));
    float rim=smoothstep(.56,.66,f)*(1.0-smoothstep(.66,.78,f));
    float back=1.0-smoothstep(15.0,60.0,angle),front=smoothstep(70.0,120.0,angle);
    vec3 illum=mix(vec3(1),uGlowCol,.6);
    c=mix(c,c*vec3(.90,.95,1.04)*.88,uLit.x*thin);
    c*=1.0-.28*uLit.y*back*thick;
    c=screenRGB(c,illum*uLit.y*back*(.35*rim+.45*thin));
    c=screenRGB(c,illum*.14*uLit.y*front*thick);
  }

  if(uPuff>.001&&uv.y>.10){
    vec2 Pa=P-.007*t*uDrift;
    float dv=noise(.4*Pa+vec2(19.3,4.7))-.5;
    float alpha=uCirA.x+8.0*dv*dv*dv*uCirA.y;
    vec2 R=turn(-alpha)*P-.007*t*uDrift;
    float ev=t*uCirB.y;
    float wobble=noise(vec2(2.6*R.x,4.0*R.y)+vec2(11.1,6.3))-.5;
    float strand=noise(vec2(.7*R.x,12.0*uCirA.z*R.y+1.5*wobble)+vec2(7.7,2.2+ev));
    float fine=noise(vec2(1.6*R.x,26.0*uCirA.z*R.y+3.2*wobble)+vec2(3.3,9.1-1.7*ev));
    float bank=noise(vec2(.35*R.x,1.5*R.y)+vec2(3.1,8.4)+t*vec2(.008,.005));
    float veil=smoothstep(.35,.95,.65*strand+.35*fine)*smoothstep(.25-uCirB.x,.85-uCirB.x,bank)*smoothstep(.10,.30,uv.y);
    vec2 cellP=6.0*uCirB.w*R;
    float cell=.55*noise(cellP+.9*wobble+vec2(4.2,1.9+.6*ev))+.30*noise(2.1*mat2(.8,.6,-.6,.8)*cellP+vec2(9.4,3.3-ev))+.15*noise(3.7*cellP+vec2(1.3,7.9));
    veil*=(1.0-uCirB.z)+uCirB.z*smoothstep(.32,.75,cell);
    vec3 material=min(uMilk*1.22*uTintHi,vec3(1));
    vec3 overlay=mix(2.0*c*material,1.0-2.0*(1.0-c)*(1.0-material),step(vec3(.5),c));
    c=mix(c,overlay,uPuff*veil*uCirA.w);
    c+=uMilk*veil*uPuff*uNight*.9;
  }
  c+=uMilk*clamp(f-.46,0.0,.40)*uNight*(.8+.4*uv.y);

  // Weather and stars always use the original clock.
  t=uTime;
  if(uWhiten!=0.0){
    float z=.5*(alt+sqrt(alt*alt+4.0))+1.0;
    float airMass=1.0/(sin(radians(z))+.15*pow(z+3.885,-1.253));
    float whiteAmount=1.0-exp(-uWhiten*airMass);
    float lowSun=1.0-smoothstep(5.0,25.0,uSun.z);
    vec3 illum=mix(vec3(1),uGlowCol,.6*lowSun);
    illum=mix(illum,illum*vec3(.88,.93,1.14),uLit.z);
    c=mix(c,illum*mix(lum(c),.92,.6),whiteAmount);
  }
  float lowBand=1.0-smoothstep(.02,.52,uv.y);
  float hazeTex=smoothstep(.30,.72,f)-.5;
  c*=1.0+.9*hazeTex*uHaze*lowBand;
  float sheet=smoothstep(.45,.95,r.y)*uDensity;
  c=mix(c,1.05*c+.015,.22*sheet);
  if(uFog>.001){
    float fogField=field(.85*A+vec2(4.1,7.7));
    float bank=smoothstep(.42,.60,.5*f+.5*fogField);
    float tatter=smoothstep(.35,.75,field(2.3*A+vec2(9.3,1.2)));
    c=mix(c,uMilk,uFog*(.10+.90*bank*(.55+.45*tatter)));
  }

  vec2 B=(uv-uGlowPos)*K;
  float d2=dot(B,B)/(uGlowSize*uGlowSize);
  c=screenRGB(c,uGlowCol*uGlow*(.60*exp(-55.0*d2)+.25*exp(-11.0*d2)));
  vec2 O=.06*(vec2(.5)-uGlowPos)*K,H=B+O;
  float patch=0.0;
  if(uHalo>.001||uDogs.x>.001)patch=.6+.4*noise(.9*A+vec2(12.7,3.9));
  if(uHalo>.001){
    float hr=length(H);
    float dy=H.y/max(hr,.0001);
    float radius=uHaloLook.x*(1.0+(.5-uGlowPos.y)*.15*dy),width=.070*uHaloLook.z;
    float envelope=smoothstep(radius-.018,radius,hr)*(1.0-smoothstep(radius,radius+1.45*width,hr));
    float x=max((hr-radius)/width,0.0);
    float phase=log(1.0+.286*.4*uHaloLook.y*x)/.286+.6*(patch-.8);
    vec3 iridescence=.5+.5*cos(6.2831*phase+vec3(0,-2.094,-4.188));
    c=screenRGB(c,iridescence*envelope*mix(vec3(1),uGlowCol,.4)*uHalo*.13*patch);
  }
  float angularUnit=uHaloLook.x/22.0;
  if(uDogs.x>.001){
    vec3 dogs=dogLobe(H,1.0,uDogs.y,angularUnit,uDogs.z)+dogLobe(H,-1.0,uDogs.y,angularUnit,uDogs.z);
    float filament=.55+.45*noise(vec2(2.2*P.x,7.0*P.y)+vec2(3.3,8.1)+t*vec2(.010,.004));
    c=screenRGB(c,dogs*patch*filament*mix(vec3(1),uGlowCol,.5)*uDogs.x*.7);
  }
  if(uCorona.x>.001){
    float distance=length(B),unit=angularUnit;
    float aureoleCore=exp(-.5*distance*distance/pow(1.4*unit,2.0));
    float width=.9*unit*mix(1.6,.8,uCorona.z);
    float mainRing=exp(-.5*pow((distance-uCorona.y)/width,2.0));
    float innerRing=exp(-.5*pow((distance-.78*uCorona.y)/width,2.0))*uCorona.z;
    vec3 ringColor=mix(vec3(.85,.72,.60),vec3(.95,.55,.35),uCorona.z);
    vec3 corona=.55*aureoleCore*vec3(.80,.86,1)+mainRing*ringColor*(.25+.35*uCorona.z)+innerRing*vec3(.55,.80,.75)*.15;
    c=screenRGB(c,corona*(.5+.5*smoothstep(.45,.70,f))*uCorona.x);
  }
  if(uRays>.001){
    float distance=max(sqrt(d2),.0001);
    vec2 direction=turn(.008*t)*B/distance;
    float n=.75*noise(direction*uRayLook.x+vec2(7.3,2.1)+.012*t)+.25*noise(direction*uRayLook.x*2.3+vec2(1.7,9.4)-.009*t);
    float beam=mix(.45,smoothstep(.30,.95,n),smoothstep(.05*uGlowSize,.22*uGlowSize,distance));
    c=screenRGB(c,uGlowCol*uRays*beam*exp(-distance*uRayLook.y));
  }
  if(uPrecip.x+uPrecip.y>.001){
    float fall=t*uPrecip.z,drop=1.0-uv.y,slant=.22*uDrift.x;
    float x=P.x-drop*slant-.010*fall*uDrift.x;
    float wobble=(noise(vec2(2.2*x,1.4*drop+.02*t))-.5)*.35;
    float envelope=noise(vec2(2.6*(x+wobble),3.7+.006*t));
    float threshold=.55-.28*uShaft.y;
    float shaft=smoothstep(threshold,threshold+.32,envelope);
    float striation=noise(vec2(13.0*x,3.0*(uv.y+.06*fall)));
    shaft*=.65+.35*smoothstep(.25,.85,striation);
    float reach=.75-.75*uShaft.z,fade=smoothstep(reach,reach+.60,uv.y);
    vec3 mid=mix(uC1,uC2,.5);float l=lum(mid),bright=smoothstep(.50,.62,l);
    vec3 mist=mix(mid,vec3(l),.5)*mix(1.10,.76,bright)+.04*(1.0-bright);
    vec3 rainTint=min(mist*vec3(.92,.96,1.03),vec3(1)),snowTint=min(mix(mist,vec3(.94,.95,.97),.55),vec3(1));
    c=mix(c,rainTint,sat(shaft*fade*.55*uPrecip.x*uShaft.x));
    c=mix(c,snowTint,sat(shaft*fade*.60*uPrecip.y*uShaft.x));
  }
  // Aurora is an explicitly selected night scene, even during polar summer.
  float auroraGate=uAurora*(1.0-uDeck);
  if(auroraGate>.001){
    float X=uv.x*uRes.x/uRes.y,W=uRes.x/uRes.y,y=uv.y;
    // deep navy overhead, a lighter blue toward the horizon
    vec3 deep=mix(vec3(.075,.105,.175),vec3(.012,.018,.048),smoothstep(0.0,.95,y));
    c=mix(c,deep+.08*c*c,.95*auroraGate);
    if(y>.15){
      vec2 sg=pixel/(3.2*uDet/300.0),cell=floor(sg);
      float sh=hash(cell);
      if(sh>=.982){
        vec2 fp=fract(sg)-.5;
        float star=smoothstep(.32,0.0,length(fp+.3*(vec2(hash(cell+7.1),hash(cell+3.3))-.5)));
        float twinkle=.6+.4*sin(t*(1.0+3.0*hash(cell+1.7))+6.28*sh);
        c+=vec3(.85,.90,1.0)*star*twinkle*(.25+.75*fract(sh*91.0))*.8*smoothstep(.15,.5,y)*auroraGate;
      }
    }
    t+=uSceneOffset.y;
    vec3 acc=vec3(0);
    vec3 green=vec3(.05,1.0,.40),lime=vec3(.55,1.0,.20),teal=vec3(.02,.82,.62),pink=vec3(1.0,.16,.36),coral=vec3(1.0,.38,.36),violet=vec3(.42,.20,1.0),auCyan=vec3(.05,.80,1.0),auBlue=vec3(.14,.38,1.0);
    float S=W/1.6;
    // a slow substorm cycle: the whole display swells and quiets over a couple of minutes
    float storm=sat(.55+.30*sin(.021*t)+.15*sin(.053*t+2.0));
    vec2 vp=vec2(.95*S,2.2);
    float angR=atan(X-vp.x,vp.y-y);
    for(int k=0;k<5;k++){
      float fk=float(k);
      // each ribbon is a curve x=cx(y) that leans, sways and curls as it climbs
      float x0=S*(k==0?.12:k==1?.50:k==2?.86:k==3?1.12:1.47)+.06*S*sin(.007*t+2.1*fk);
      float lean=.75*(x0-vp.x)/(.5-vp.y);
      float lo=k==0?.06:k==1?.24:k==2?.26:k==3?.0:.06;
      float hi=k==0?1.15:k==1?.90:k==2?1.3:k==3?1.25:1.1;
      // The floor offsets are bounded by ±.05 and ±.02. Outside this range the curtain is zero.
      if(y<=lo-.07||y>=hi+.05)continue;
#ifdef ZF_CURTAIN_CACHE
      vec2 coord=pixel/ZF_CURTAIN_WIDTH;
      float band=(fk+.5)/5.0;
      vec2 column=texture2D(uCurtains,vec2(coord.x,band)).xy;
      vec2 row=texture2D(uCurtains,vec2(coord.y,band)).zw;
#else
      vec2 column=curtainColumn(X,fk,t);
      vec2 row=curtainRow(y,fk,t);
#endif
      float lo2=lo+.10*(column.x-.5);
      float h=y-lo2;
      float env=smoothstep(0.0,.26,h+.04*(column.y-.5));
      if(env==0.0)continue;
      env=pow(env,1.3)*(.55+.45*exp(-max(h,0.0)/.30))*(1.0-smoothstep(hi-.45,hi+.05,y));
      float cx=x0+lean*(y-.5)+(.16+.06*fract(fk*.7))*sin(2.4*y+1.7*fk+.045*t)
        +.30*(row.x-.5)
        // folds that travel up the curtain, deeper when the display is active
        +(.020+.022*storm)*sin(6.0*y-.34*t+2.3*fk)*smoothstep(.1,.5,y);
      float w=(k==3?.25:.085+.05*fract(fk*.37))*(.65+.7*y);
      float sd=k==2||k==4?-1.0:1.0;
      float d=sd*(X-cx)/w;
      // a crisp leading edge and a long soft trailing side
      float prof=(d<0.0?exp(-d*d*2.4):exp(-d*d*.55))+.45*exp(-d*d*7.0);
      float soft=exp(-d*d*.12);
      // rays run along the ribbon, so they curve with it
      // two ray sets sliding opposite ways along the curtain, so the rays shimmer
      float ray=1.0;
      if(h<.75){
        ray=.62+.38*smoothstep(.2,.8,noise(vec2(70.0*angR-.09*t,.8*y+fk-.02*t)))*(.50+.50*noise(vec2(170.0*angR+3.0+.13*t,1.3*y)));
        ray=mix(ray,1.0,smoothstep(.30,.75,h));
      }
      float hot=.45+.85*smoothstep(.30,.75,row.y);
      float breathe=.72+.28*smoothstep(.2,.8,noise(vec2(.05*t+3.7*fk,fk)));
      // bright knots that climb each curtain, a little faster on each one
      float surge=sat(.5+.5*sin(4.2*y+.9*X-(.16+.05*fk)*t+2.7*fk));surge*=surge*surge;
      hot*=.78+.55*surge*(.4+.6*storm);
      vec3 tint;
      if(k==3){
        tint=mix(coral,pink,smoothstep(.12,.40,y));
        tint=mix(tint,green,clamp(.80*smoothstep(.3,1.6,d)+1.0-smoothstep(lo,lo+.26,y),0.0,1.0));
        tint=mix(tint,vec3(.80,.15,.85),.5*smoothstep(.78,1.1,y));
      }else if(k==1){
        tint=mix(teal,violet,smoothstep(lo+.05,lo+.35,y));
      }else{
        tint=mix(green,teal,smoothstep(lo+.25,hi,y));
        if(k==0)tint=mix(tint,violet,.35*smoothstep(.7,1.0,y));
      }
      // each curtain wanders through its own palette over a couple of minutes:
      // green, cyan, deep blue and back, with the hue climbing a little up the curtain
      float hueA=fract(.0035*t+.27*fk+.10*y);
      vec3 shade=hueA<.34?mix(green,auCyan,hueA*2.94):hueA<.67?mix(auCyan,auBlue,(hueA-.34)*3.03):mix(auBlue,green,(hueA-.67)*3.03);
      float drift2=smoothstep(.15,.85,noise(vec2(.006*t+1.3*fk,4.0+fk)));
      tint=mix(tint,shade,(k==3?.30:.45+.40*drift2));
      if(k!=3)tint=mix(tint,vec3(.80,.10,.22),.50*smoothstep(.35,.90,h));

      tint=mix(tint,lime,.40*(1.0-smoothstep(.02,.14,h)));
      tint=mix(tint,vec3(.72,.18,.85),.35*(1.0-smoothstep(0.0,.07,h)));
      float gain=k==1?.42:k==3?1.55:k==2?.9:1.0;
      acc+=1.15*tint*(prof*ray+(k==3?.10:.22)*soft)*env*hot*breathe*gain*(.82+.30*storm);
    }
    acc*=(.30+.70*smoothstep(0.0,.22,y))*(1.0-.45*smoothstep(.90,1.0,y));
    c+=vec3(.025,.065,.035)*exp(-pow((y-.07)/.05,2.0))*auroraGate;
    // soft highlight roll-off: overlaps glow, cores go pale instead of clipping
    vec3 glow=1.0-exp(-1.7*acc);
    glow+=vec3(.9,1.0,.95)*.22*smoothstep(1.1,2.4,max(acc.r,max(acc.g,acc.b)));
    float cover=min(1.0,max(glow.r,max(glow.g,glow.b)))*auroraGate;
    c=c*(1.0-.75*cover)+glow*auroraGate*.92;
    // the land: rolling hills that catch a little of the light, and a spruce line in front
    float edgeW=1.4/uRes.y;
    // Maximum ridge height is .23 and the tallest spruce reaches .172.
    if(y<.231+edgeW){
      float ridge=.055+.120*noise(vec2(2.1*X+2.0,7.0))+.045*noise(vec2(4.7*X,2.0))+.010*noise(vec2(13.0*X,4.0));
      float gnd=.032+.020*noise(vec2(1.9*X,11.0));
      float trees=gnd,cw=1.0/40.0,ci=floor(X/cw);
      float stand=.35+.65*smoothstep(.22,.60,noise(vec2(1.1*X+.5,5.0)));
      for(int j=-1;j<=1;j++){
        float id=ci+float(j);
        float th=(.035+.085*pow(hash(vec2(id,3.7)),1.4))*stand*step(.12,hash(vec2(id,9.1)));
        float tx=(id+.5+.7*(hash(vec2(id,1.3))-.5))*cw;
        float u=abs(X-tx)/(.24*th+.0015);
        // a spruce: a narrow cone with a few drooping tiers
        float tier=.10*th*abs(fract(7.0*(y-gnd)/max(th,.001))-.5);
        trees=max(trees,gnd+th*(1.0-u)-tier);
      }
      float onRidge=1.0-smoothstep(ridge-edgeW,ridge+edgeW,y),onTrees=1.0-smoothstep(trees-edgeW,trees+edgeW,y);
      vec3 hill=vec3(.020,.027,.046)+.20*glow*vec3(.30,.50,.46)*smoothstep(ridge-.06,ridge,y);
      c=mix(c,hill,onRidge*auroraGate*.90);
      c=mix(c,vec3(.004,.006,.011),onTrees*auroraGate);
    }
  }

  float vignette=length((uv-.5)*vec2(uRes.x/uRes.y,1));
  c*=1.0-.20*smoothstep(.6,1.3,vignette);
  if(uLutAmt>.001){
    vec3 sampleColor=clamp(c,0.0,1.0);float blue=32.0*sampleColor.b,lower=floor(blue),upper=min(lower+1.0,32.0);
    vec2 p0=vec2((33.0*lower+32.0*sampleColor.r+.5)/1089.0,(32.0*sampleColor.g+.5)/33.0);
    vec2 p1=vec2((33.0*upper+32.0*sampleColor.r+.5)/1089.0,p0.y);
    c=mix(c,mix(texture2D(uLut,p0).rgb,texture2D(uLut,p1).rgb,fract(blue)),uLutAmt);
  }
  vec3 floorColor=mix(uFloorH,uFloorZ,sat(uv.y));
  c=floorColor+c*(1.0-floorColor);
  float grain=((hash(pixel)+hash(pixel+17.13)+hash(pixel+41.77))/3.0-.5)*uGrain*1.7;
  float dither=(hash(1.7*pixel+31.0)-.5)*1.6/255.0;
  gl_FragColor=vec4(c+grain+dither,uAlpha);
}
`;
