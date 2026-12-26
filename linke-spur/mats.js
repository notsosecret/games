// Materials. three.js does the lighting; the patches here add haze, headlights, road paint and ground detail.
import * as T from '../drift/lib/three.min.js?v=1';
export const U = { // shared by every patched material
  uHaze: { value: 1 / 9000 }, uHazeC: { value: new T.Color(0.6, 0.7, 0.82) }, uSunC: { value: new T.Color(1, 0.9, 0.7) }, uSunV: { value: new T.Vector3(0, 1, 0) },
  uHead: { value: 0 }, uHeadP: { value: new T.Vector3() }, uHeadD: { value: new T.Vector3(0, 0, -1) }, uNight: { value: 0 }, uHigh: { value: 0 }, uLampN: { value: 0 }, uLamp: { value: Array.from({ length: 8 }, () => new T.Vector3()) }, // main beam, and the street lamps nearest to the car
  uSnow: { value: 0 }, uLeaf: { value: 0 }, uGold: { value: 0 }, // the season: snow, leaves on the trees, autumn colours
  uWet: { value: 0 }, uTime: { value: 0 }, uBlue: { value: 0 }, uBlueP: { value: new T.Vector3() }, // where the blue lights are, and how bright
};
const HEAD = `uniform float uHaze,uHead,uNight,uWet,uTime;uniform vec3 uHazeC,uSunC,uSunV,uHeadP,uHeadD;uniform float uBlue;uniform vec3 uBlueP;uniform float uSnow,uLeaf,uGold;
const vec3 SNOW=vec3(.79,.81,.845);uniform float uHigh;uniform int uLampN;uniform vec3 uLamp[8];
vec3 blues(vec3 alb,vec3 vp){if(uBlue<=0.)return vec3(0.);float d=length(vp-uBlueP);return (alb+.012)*vec3(.03,.2,1.)*uBlue*smoothstep(.3,2.6,d)/(9.+d*d);}
vec3 hazed(vec3 c,vec3 vp){float d=length(vp);float f=1.-exp(-pow(d*uHaze,1.15));float s=pow(max(0.,dot(normalize(vp),uSunV)),6.);return mix(c,mix(uHazeC,uSunC,s*.55),f);}
vec3 lamps(vec3 alb,vec3 vp){if(uHead<=0.)return vec3(0.);vec3 r=vp-uHeadP;float d=length(r);vec3 n=r/d,R=normalize(vec3(-uHeadD.z,0.,uHeadD.x));float a=dot(n,uHeadD),up=n.y-uHeadD.y,x=dot(n,R);
float cut=-.012+clamp(x,0.,.16)*.2,low=1.-smoothstep(cut-.012,cut+.012,up);float beam=(smoothstep(.72,.985,a)*.3+smoothstep(.955,.999,a)*.75)*(low+.05*(1.-low));float hi=uHigh*smoothstep(.975,.9995,a)*1.25;
vec3 c=alb*uHead*vec3(1.,.97,.9)*(beam*7.5/(1.+d*d*.0011)+hi*8./(1.+d*d*.00022))*smoothstep(.6,5.,d);
for(int i=0;i<8;i++){if(i>=uLampN)break;vec3 q=vp-uLamp[i];float h=dot(q,q);c+=alb*vec3(1.,.8,.52)*uHead*52./(14.+h)*smoothstep(1500.,300.,h);}return c;}
`;
export function patch(m, o = {}) {
  m.fog = false; m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, o.uniforms); if (o.vert) sh.vertexShader = o.vert(sh.vertexShader);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + (o.head || ''));
    if (o.color) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.rough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.metal) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + o.metal);
    f = f.replace('#include <opaque_fragment>', (o.glow || '') + '\noutgoingLight+=lamps(diffuseColor.rgb,-vViewPosition)+blues(diffuseColor.rgb,-vViewPosition);\noutgoingLight=hazed(outgoingLight,-vViewPosition);\n#include <opaque_fragment>');
    sh.fragmentShader = f;
  }; m.customProgramCacheKey = () => o.key || 'plain'; return m;
}
export function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
export function tex(c, o = {}) { const t = new T.CanvasTexture(c); t.colorSpace = o.data ? '' : T.SRGBColorSpace; if (o.rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = o.an || 4; return t; }
// Tileable noise: R fine grain, G blotches, B large patches.
function noise() {
  const N = 512, lay = (cells, seed) => { let a = seed; const g = new Float32Array(cells * cells).map(() => { a = (a * 16807) % 2147483647; return a / 2147483647; }), o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * cells, v = y / N * cells, i = u | 0, j = v | 0; let fx = u - i, fy = v - j; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); const q = (p, r) => g[(r % cells) * cells + p % cells]; o[y * N + x] = (q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy; } return o; };
  const a = lay(256, 11), b = lay(128, 23), c = lay(64, 37), d = lay(32, 41), e = lay(16, 53), f = lay(8, 67), g = lay(4, 71);
  return tex(canvas(N, N, x => { const im = x.createImageData(N, N); for (let i = 0; i < N * N; i++) { im.data[i * 4] = 255 * (a[i] * 0.55 + b[i] * 0.45); im.data[i * 4 + 1] = 255 * (c[i] * 0.3 + d[i] * 0.35 + e[i] * 0.35); im.data[i * 4 + 2] = 255 * (d[i] * 0.12 + e[i] * 0.23 + f[i] * 0.3 + g[i] * 0.35); im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); }), { data: true, rep: true, an: 8 });
}
export const N = { value: null }; export const M = {};
const pos = 'vec4 worldPosition4=modelMatrix*vec4(transformed,1.);';
export function init(far, treeTex) {
  N.value = noise(); const un = { uN: N };
  M.road = patch(new T.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }), { key: 'road', uniforms: un,
    vert: v => v.replace('#include <common>', '#include <common>\nattribute vec2 aD;attribute vec3 aW;varying vec2 vD;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD;vW=aW;'),
    head: `uniform sampler2D uN;varying vec2 vD;varying vec3 vW;float paintV;
float band(float x,float c,float w,float a){return smoothstep(-a,a,w*.5-abs(x-c));}
float dash(float s,float on,float all,float a){float p=mod(s,all);float b=clamp(all*.5/max(a,1e-3)-1.,0.,1.);float h=smoothstep(-a,a,p)*smoothstep(-a,a,on-p)+smoothstep(-a,a,p-all);return mix(on/all,h,b);}`,
    color: `float x=vD.x,s=vD.y,ax=fwidth(x)*.7+.003,as=fwidth(s)*.7+.01,tw=vW.x,au=vW.y;
vec3 n1=texture2D(uN,vD*vec2(.42,.42)).rgb,n2=texture2D(uN,vD*vec2(.13,.021)).rgb,n3=texture2D(uN,vD*vec2(.011,.0021)).rgb;
float near=1.-smoothstep(20.,90.,length(vViewPosition));
float g=.112+.03*(n2.g-.5)+.035*(n3.b-.5)+(n1.r-.5)*.07*near;
float lw=tw<0.?-tw:3.75;float ln=mod(x,lw)-lw*.5;float bare=tw<0.?step(au,4.5):1.;float wheel=bare*exp(-pow((abs(ln)-.85)*2.6,2.));g*=1.-.1*wheel;g+=.012*bare*exp(-ln*ln*3.); // bare is 0 in the middle of a junction, where cars go every way
float patchy=step(.86,fract(sin(floor(s/140.)*12.9898+floor(x/3.75)*4.1)*43758.5));g*=1.-.2*patchy*bare;
float sk=step(.62,n3.g)*exp(-pow((abs(ln)-.8)*5.,2.))*.12*bare;g*=1.-sk;
float seam=tw<0.?0.:band(x-3.75*floor(x/3.75+.5),.11,.025,ax)*.35;g*=1.-seam*near;
vec3 col=vec3(g*1.03,g*1.0,g*.95);
float p=0.;if(tw<0.){ // country road: centre line and edge lines, au tells which
float w=-tw;float c=band(x,0.,.13,ax);p=au>2.5?0.:au>1.5?c*dash(s,3.,9.,as):au>.5?c:c*dash(s,4.,12.,as);if(au<1.5||au>2.5)p=max(p,band(x,w+.02,.13,ax));if(au>2.5)p=max(p,band(x,-.05,.13,ax));if(au>3.5)p=0.;}else{
p=band(x,-.17,.3,ax);
for(int i=1;i<5;i++){float c=float(i)*3.75;if(c<tw-1.1)p=max(p,band(x,c,.15,ax)*dash(s,6.,18.,as));}
if(au>.35){p=max(p,band(x,tw,.3,ax)*dash(s,6.,12.,as));p=max(p,band(x,tw+au+.15,.3,ax));if(au>4.6)p=max(p,band(x,tw+3.75,.15,ax)*dash(s,6.,18.,as));}else p=max(p,band(x,tw+.15,.3,ax));}
p*=.86+.14*n1.g-.25*smoothstep(.6,.8,n1.r)*near;paintV=p;diffuseColor.rgb=mix(col,vec3(.74,.74,.7),p);
if(uSnow>0.){float w0=tw<0.?-tw:tw+au,off=max(x-w0+.35,(tw<0.?-w0-x:-x)+.35);float sl=smoothstep(-.25,.5,off+(n2.g-.5)*1.1+(n3.g-.5)*.6);sl=max(sl,bare*smoothstep(.56,.72,n3.g*.6+n2.b*.5)*exp(-ln*ln*9.)*.55);diffuseColor.rgb=mix(diffuseColor.rgb*1.08+.012,SNOW*(.72+.35*n1.g),sl*uSnow*.92);}
float pud=uWet*smoothstep(.35,.62,n3.g*.5+n2.g*.5+wheel*.12);diffuseColor.rgb*=1.-.5*uWet;`,
    glow: 'outgoingLight*=1.-.35*uWet;',
    rough: 'roughnessFactor=mix(roughnessFactor,mix(.5,.22,pud),uWet);' });
  const g = { uniforms: { ...un, uL: { value: null } } };
  M.land = Array.from({ length: 18 }, () => { const u = { value: null }; const m = patch(new T.MeshLambertMaterial(), { key: 'land', uniforms: { uN: N, uL: u },
    vert: v => v.replace('#include <common>', '#include <common>\nattribute vec4 aG;varying vec4 vG;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=aG;vP=position;'),
    head: 'uniform sampler2D uN,uL;varying vec4 vG;varying vec3 vP;',
    color: `vec3 sat=texture2D(uL,vG.xy).rgb;sat=pow(sat,vec3(2.2));float e=vG.z,wt=smoothstep(.45,.6,vG.w);
vec3 a=texture2D(uN,vP.xz*.31).rgb,b=texture2D(uN,vP.xz*.037+.3).rgb;float dist=length(vViewPosition);float nr=1.-smoothstep(25.,160.,dist);
float det=1.+(a.r-.5)*1.1*nr+(b.g-.5)*.55+(a.g-.5)*.4*nr;sat*=1.55;float hi=max(sat.r,max(sat.g,sat.b));sat*=1./(1.+max(0.,hi-.2)*2.4); // concrete and roofs in the aerial colours are not snow
float green=clamp((sat.g-max(sat.r,sat.b))*14.+.35,0.,1.);sat=mix(sat,sat*vec3(.98,1.12,.72),green*.75);
vec3 verge=mix(vec3(.075,.105,.028),vec3(.15,.15,.062),b.b*.9+a.g*.25-.15);
vec3 c=mix(verge,sat,smoothstep(7.,26.,e));c*=det;c=mix(c,vec3(.17,.16,.14)*(.7+.6*a.r),(1.-smoothstep(.15,.9,e+(a.g-.5)*.9))*.85);
if(uGold>0.){float gr=clamp((c.g-c.r)*30.+.4,0.,1.);c=mix(c,c*vec3(1.45,1.02,.6),.45*gr);c=mix(c,vec3(.34,.15,.03)*(.6+a.r),smoothstep(.62,.8,a.g*.55+b.g*.5)*nr*.7);}
if(uLeaf>uGold)c*=vec3(.92,1.1,.8);
if(uSnow>0.){float lum=dot(c,vec3(.3,.6,.1));float k=smoothstep(.015,.07,lum+(a.g-.5)*.03)*.75+.2;k=mix(k,k*(.55+.45*smoothstep(.25,.6,a.g*.5+b.b*.5)),nr*.6);c=mix(c,SNOW*(.86+.2*b.g+.1*(a.r-.5)*nr),clamp(k*uSnow*smoothstep(-.6,.5,e+(a.g-.5)*1.5+.3),0.,1.));}
diffuseColor.rgb=mix(c,vec3(.012,.05,.06)+.02*a.g,wt);diffuseColor.rgb*=1.-.2*uWet;`,
    glow: 'if(wt>.0){vec3 V=normalize(vViewPosition);float fr=pow(1.-max(0.,abs(dot(V,normal))),4.);outgoingLight+=wt*fr*uHazeC*.75;}' }); m.uL = u; return m; });
  M.farMade = map => patch(new T.MeshLambertMaterial({ map }), { key: 'far', uniforms: un,
    vert: v => v.replace('#include <common>', '#include <common>\nvarying vec3 vP;varying vec2 vW;').replace('#include <begin_vertex>', `#include <begin_vertex>
vW=position.xz/9000.;vP=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;float dd=dot(vP.xz,vP.xz);transformed.y-=dd/14600000.;`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n'),
    head: 'uniform sampler2D uN;varying vec3 vP;varying vec2 vW;',
    color: `diffuseColor.rgb*=1.5;{float q=length(vP);float a=1.-smoothstep(400.,2600.,q),b=1.-smoothstep(2500.,9000.,q);if(b>0.)diffuseColor.rgb*=1.+(texture2D(uN,vW*310.).r-.5)*1.1*a+(texture2D(uN,vW*47.).g-.5)*.55*a+(texture2D(uN,vW*13.).g-.5)*.3*b;}{float g=clamp((diffuseColor.g-max(diffuseColor.r,diffuseColor.b))*14.+.3,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.96,1.1,.74),g*.7);if(uGold>0.)diffuseColor.rgb*=mix(vec3(1.),vec3(1.3,1.,.7),g*.5);if(uSnow>0.){float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1));float lake=step(diffuseColor.g,diffuseColor.b*1.06)*(1.-smoothstep(.05,.09,lum));diffuseColor.rgb=mix(diffuseColor.rgb,SNOW*.95,uSnow*(1.-lake)*(.22+.72*smoothstep(.03,.1,lum)));}}` }); M.far = M.farMade(far);
  M.tree = patch(new T.MeshLambertMaterial({ map: treeTex, alphaTest: 0.42, side: T.DoubleSide }), { key: 'tree', uniforms: un,
    vert: v => v.replace('#include <common>', '#include <common>\nattribute vec4 aC;attribute vec2 aT;varying float vT;varying float vTop;varying float vK;varying float vS;varying vec3 vTint;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nfloat sp=aT.x;vMapUv=vec2((mod(sp,4.)+.004+(aC.x+.5)*.992)*.25,1.-(floor(sp/4.)+.996-aC.y*.992)*.5);vT=aT.y;vS=sp;vTop=aC.y;vTint=sp<2.5||(sp>4.5&&sp<5.5)?vec3(1.02,1.,.92):sp>6.5?vec3(.9,.95,.8):sp>5.5?vec3(.74,.84,.7):vec3(.95,.92,.88);vK=sp>2.5&&sp<4.5?.38:.08;')
      .replace('#include <beginnormal_vertex>', `vec3 cR=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);cR=normalize(cR);vec3 cF=vec3(cR.z,0.,-cR.x);if(dot(cF,cameraPosition-(modelMatrix*vec4(position,1.)).xyz)<0.)cF=-cF;vec3 objectNormal=normalize(cR*aC.x*1.5+vec3(0.,.35+.5*aC.y,0.)+cF*.75);`)
      .replace('#include <begin_vertex>', 'vec3 transformed=position+cR*aC.x*aC.z+vec3(0.,aC.y*aC.w,0.);'),
    head: 'uniform sampler2D uN;varying float vT;varying float vTop;varying float vK;varying float vS;varying vec3 vTint;', color: '{vec2 q=vMapUv*vec2(2048.,1024.);float l=.5*log2(max(1e-6,max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));diffuseColor.a*=1.+vK*clamp(l,0.,6.);}diffuseColor.rgb*=vT*(.62+.5*vTop)*vTint;if(uLeaf+uSnow>0.){float sp=floor(vS+.5);bool leafy=sp>2.5&&sp<4.5||sp>5.5&&sp<6.5;vec3 n=texture2D(uN,vMapUv*vec2(9.,4.5)+vT*3.7).rgb,m=texture2D(uN,vMapUv*vec2(2.6,1.3)+vT).rgb;vec3 f=texture2D(uN,vMapUv*vec2(38.,19.)+vT*5.1).rgb;float pre=fract(vT*917.3);if(leafy&&uLeaf>0.){float a=textureLod(map,vMapUv,5.).a,c=smoothstep(.24,.36,a*.8+(m.g-.5)*.5+(n.g-.5)*.5+(f.g-.5)*.55)*(sp>5.5?1.:smoothstep(.2,.3,vTop+(m.g-.5)*.2));float hole=smoothstep(.36,.46,f.g*.6+n.g*.4+a*.3-(uGold>.5?.06:0.));c*=hole;if(c>.5){vec3 g=mix(vec3(.07,.125,.028),vec3(.13,.17,.035),pre);if(uGold>.5)g=pre<.4?mix(vec3(.42,.2,.025),vec3(.5,.33,.05),pre*2.5):pre<.75?vec3(.36,.11,.022):vec3(.22,.2,.05);diffuseColor.rgb=g*(.2+1.15*(n.g*.5+f.g*.5)*(.5+m.b))*(.55+1.1*smoothstep(.35,.75,f.r*.6+f.g*.4))*(.6+.65*vTop);diffuseColor.a=1.;}}if(uSnow>0.){float d=leafy?.5*smoothstep(.5,.62,f.g*.6+n.g*.4):sp>6.5?.75*smoothstep(.2,.8,vTop+n.g-.5):smoothstep(.46,.6,f.g*.45+n.g*.2+m.g*.25+diffuseColor.g*1.5)*.9;diffuseColor.rgb=mix(diffuseColor.rgb,SNOW*.85,d*uSnow);}}' }); // thin twigs stay visible far away
  // three flips normals on back faces; the sprites always want the front one.
  const old = M.tree.onBeforeCompile; M.tree.onBeforeCompile = sh => { old(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
  M.house = patch(new T.MeshLambertMaterial({ vertexColors: true }), { key: 'house', uniforms: un,
    vert: v => v.replace('#include <common>', '#include <common>\nattribute vec3 aU;varying vec3 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=aU;'),
    head: 'uniform sampler2D uN;varying vec3 vU;float lit;vec3 xmas;',
    color: `lit=0.;xmas=vec3(0.);{float k=vU.z;vec3 q=texture2D(uN,vU.xy*.11).rgb;diffuseColor.rgb*=.86+.28*q.g;
if(k>.5&&k<1.5){vec2 c=vec2(2.9,2.8),p=mod(vU.xy,c)/c,id=floor(vU.xy/c);float w=step(.3,p.x)*step(p.x,.68)*step(.3,p.y)*step(p.y,.78);float fr=step(.25,p.x)*step(p.x,.73)*step(.26,p.y)*step(p.y,.82);float r=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5);w*=step(.12,r);fr*=step(.12,r);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.36,.28),fr*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.065,.08),w);lit=w*step(.6,fract(r*7.3));
if(uSnow*uNight>.2){float own=step(.52,fract(sin(floor(vU.x/14.)*7.7+id.y*3.1)*917.));vec2 e=abs(p-vec2(.49,.54))-vec2(.215,.255);float ring=step(max(e.x,e.y),.05)*step(0.,max(e.x,e.y));vec2 d=fract(p*vec2(13.,12.))-.5;float dot0=smoothstep(.45,.1,length(d));float h=fract(sin(dot(floor(p*vec2(13.,12.))+id,vec2(3.1,5.7)))*91.);xmas=ring*dot0*own*(r<.45?vec3(1.,.72,.35):h<.33?vec3(1.,.15,.08):h<.66?vec3(.15,.9,.2):vec3(.2,.4,1.))*2.6;}}
if(k>1.5&&k<2.5){vec2 p=vec2(mod(vU.x,1.6)/1.6,mod(vU.y,3.4)/3.4);float w=step(.06,p.x)*step(.4,p.y)*step(p.y,.82);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.09,.11),w*.9);lit=w*step(.75,fract(sin(dot(floor(vU.xy/vec2(4.8,3.4)),vec2(12.98,78.23)))*43758.5));}
if(k>4.5&&k<6.5){ // churches: tall round-headed windows, and on the tower the louvres of the bells
float x=vU.x,y=vU.y;float w=0.;if(k<5.5){float q=abs(mod(x+2.1,4.2)-2.1);w=step(q,.62)*step(2.6,y)*step(y,5.6)+step(length(vec2(q,y-5.6)),.62)*step(5.6,y);w=min(w,1.);lit=w*.8;}else{w=step(abs(x),.55)*step(1.9,y)*step(y,3.7)+step(length(vec2(x,y-1.9)),.55)*step(y,1.9);w=min(w,1.);float r=length(vec2(x,y-5.2));float ck=step(r,.95);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.62,.58),ck);diffuseColor.rgb*=1.-.85*ck*max(step(.82,r),max(step(abs(x),.05)*step(5.2-.7,y)*step(y,5.2),step(abs(y-5.2),.05)*step(0.,x)*step(x,.5)));}
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.055,.06),w);}
if(k>2.5&&k<3.5){diffuseColor.rgb*=mix(.8+.35*smoothstep(.1,.25,fract(vU.x*3.2)),1.09,clamp(fwidth(vU.x*3.2)*2.5-.25,0.,1.));}
if(k>3.5&&k<4.5){diffuseColor.rgb*=mix(.78+.3*smoothstep(.05,.3,fract(vU.y*2.6)),1.03,clamp(fwidth(vU.y*2.6)*2.5-.25,0.,1.));}
if(uSnow>0.){float up=abs(dot(normalize(vNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz));vec3 q2=texture2D(uN,vU.xy*.05).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,SNOW*(.9+.2*q2.g),uSnow*smoothstep(.35,.6,up)*(.8+.2*smoothstep(.3,.45,q2.g)));}}`,
    glow: 'outgoingLight+=vec3(1.,.72,.38)*lit*uNight*.9+xmas*uNight;' });
  M.flat = patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { key: 'flat', uniforms: un,
    vert: v => v.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'), head: 'uniform sampler2D uN;varying vec3 vP;',
    color: 'diffuseColor.rgb*=(.55+.9*texture2D(uN,vP.xz*.33+vP.y*.3).r)*(.72+.56*texture2D(uN,vP.xz*.043+vP.y*.07).g);if(uSnow>0.){float up=abs(dot(normalize(vNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz));diffuseColor.rgb=mix(diffuseColor.rgb,SNOW*(.8+.3*texture2D(uN,vP.xz*.1).g),uSnow*smoothstep(.5,.85,up)*smoothstep(.02,.06,diffuseColor.g-diffuseColor.b+.02));}' });
  M.steel = patch(new T.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 0.42, metalness: 0.75, side: T.DoubleSide }), { key: 'steel' });
  M.side = patch(new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), { key: 'flat', uniforms: un,
    vert: v => v.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'), head: 'uniform sampler2D uN;varying vec3 vP;',
    color: 'diffuseColor.rgb*=(.55+.9*texture2D(uN,vP.xz*.33+vP.y*.3).r)*(.72+.56*texture2D(uN,vP.xz*.043+vP.y*.07).g);if(uSnow>0.){float up=abs(dot(normalize(vNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz));diffuseColor.rgb=mix(diffuseColor.rgb,SNOW*(.8+.3*texture2D(uN,vP.xz*.1).g),uSnow*smoothstep(.5,.85,up)*smoothstep(.02,.06,diffuseColor.g-diffuseColor.b+.02));}' });
  return M;
}
export const signMat = t => patch(new T.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0, transparent: false, alphaTest: 0.5 }), { key: 'sign', glow: 'outgoingLight+=diffuseColor.rgb*uNight*uHead*smoothstep(260.,20.,length(vViewPosition))*.55;' });
export { T };
