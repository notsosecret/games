// Sky, sun, clouds and the four kinds of light.
import * as Seasons from './seasons.js?v=2';
import { T, U, N } from './mats.js?v=14';
const RAD = Math.PI / 180;
export const LOOKS = { // az is measured from north; the drive heads west and north-west
  morning: { name: 'Morning', az: 118, el: 31, sun: [1, 0.93, 0.8], sunI: 3.1, sky: [0.5, 0.64, 0.92], land: [0.24, 0.25, 0.17], amb: 1.25, zen: [0.07, 0.2, 0.56], hor: [0.52, 0.68, 0.88], haze: [0.5, 0.62, 0.78], hz: 1 / 30000, cloud: 0.2, exp: 1.0 },
  evening: { name: 'Evening', az: 262, el: 9, sun: [1, 0.62, 0.32], sunI: 3.0, sky: [0.5, 0.52, 0.72], land: [0.26, 0.2, 0.14], amb: 1.35, zen: [0.1, 0.17, 0.4], hor: [0.93, 0.6, 0.36], haze: [0.72, 0.53, 0.42], hz: 1 / 15000, cloud: 0.3, exp: 1.08 },
  rain: { name: 'Rain', az: 190, el: 38, sun: [0.8, 0.86, 0.95], sunI: 0.35, sky: [0.62, 0.68, 0.76], land: [0.2, 0.21, 0.19], amb: 1.75, zen: [0.28, 0.32, 0.38], hor: [0.5, 0.54, 0.58], haze: [0.47, 0.51, 0.55], hz: 1 / 1500, cloud: 1, exp: 0.95, wet: 1, head: 0.35 },
  night: { name: 'Night', az: 170, el: 36, sun: [0.5, 0.62, 1], sunI: 0.1, sky: [0.1, 0.14, 0.26], land: [0.02, 0.022, 0.03], amb: 0.6, zen: [0.0035, 0.006, 0.018], hor: [0.02, 0.026, 0.045], haze: [0.012, 0.016, 0.028], hz: 1 / 7000, cloud: 0.35, exp: 1.15, night: 1, head: 1 },
};
let dome, sun, hemi, scene, look, pm, rend, env;
const u = { zen: { value: new T.Color() }, hor: { value: new T.Color() }, sunC: { value: new T.Color() }, sunD: { value: new T.Vector3() }, cloud: { value: 0 }, night: { value: 0 }, uN: N, t: { value: 0 } };
export function init(sc, r) { scene = sc; rend = r; pm = new T.PMREMGenerator(r);
  dome = new T.Mesh(new T.SphereGeometry(1, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*(position*50.),1.);gl_Position=vec4(p.xy,0.,p.w);}',
    fragmentShader: `varying vec3 d;uniform vec3 zen,hor,sunC,sunD;uniform float cloud,night,t;uniform sampler2D uN;
void main(){vec3 r=normalize(d);float h=max(r.y,0.);vec3 c=mix(hor,zen,pow(smoothstep(0.,.75,h),.55));float m=max(0.,dot(r,sunD));c+=sunC*(pow(m,8.)*.12+pow(m,64.)*.28)*(1.-night)*(1.-cloud*.6);float disc=smoothstep(.99975,.9999,m)*(1.-smoothstep(.6,1.,cloud));c+=sunC*disc*mix(18.,1.4,night);
if(night>.5&&h>0.){vec2 g=vec2(atan(r.z,r.x)*70.,r.y*110.);vec2 i=floor(g);float q=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5);vec2 f=fract(g)-.5;c+=vec3(.8,.85,1.)*step(.972,q)*smoothstep(.16,.0,length(f))*fract(q*77.)*smoothstep(.02,.3,h);}
if(h>.004){vec2 p=r.xz/(r.y+.075);vec2 w=p*.055+t*.0006;float a=texture2D(uN,w).b*.5+texture2D(uN,w*2.7+.3).b*.27+texture2D(uN,w*6.1+.7).g*.15+texture2D(uN,w*15.).g*.08;float e=mix(.72,.12,cloud);float k=smoothstep(e-.13,e+.2,a+.04);float b=texture2D(uN,w+sunD.xz*.012).b*.5+texture2D(uN,w*2.7+.3+sunD.xz*.03).b*.27+.115;float sh=clamp(.62+(a-b)*3.2,.25,1.);
vec3 lit=mix(hor*.72+zen*.25,sunC*.95+hor*.25,sh*(1.-smoothstep(.75,1.,cloud)*.8));lit=mix(lit,vec3(.05,.055,.075)*.45,night);k*=smoothstep(.01,.16,h);c=mix(c,mix(hor,lit,smoothstep(.02,.22,h)),k*.92);}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); dome.frustumCulled = false; dome.renderOrder = -10; dome.layers.set(1); scene.add(dome);
  sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); const c = sun.shadow.camera; c.left = c.bottom = -42; c.right = c.top = 42; c.near = 1; c.far = 260; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target); hemi = new T.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi); }
export function set(k) { look = Seasons.look(LOOKS[k]); const a = look.az * RAD, e = look.el * RAD; u.sunD.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); u.sunC.value.setRGB(...look.sun); u.zen.value.setRGB(...look.zen); u.hor.value.setRGB(...look.hor); u.cloud.value = look.cloud; u.night.value = look.night || 0;
  sun.color.setRGB(...look.sun); sun.intensity = look.sunI; hemi.color.setRGB(...look.sky); hemi.groundColor.setRGB(...look.land); hemi.intensity = look.amb; U.uHaze.value = look.hz; U.uHazeC.value.setRGB(...look.haze); U.uSunC.value.setRGB(look.sun[0] * (look.night ? 0.02 : 1), look.sun[1] * (look.night ? 0.02 : 0.9), look.sun[2] * (look.night ? 0.03 : 0.8)); if (look.wet) U.uSunC.value.setRGB(0.5, 0.53, 0.56); U.uHead.value = look.head || 0; U.uNight.value = look.night || (look.wet ? 0.3 : 0); U.uWet.value = look.wet || 0; rend.toneMappingExposure = look.exp;
  const s = new T.Scene(), m = new T.Mesh(dome.geometry, dome.material); m.frustumCulled = false; m.scale.set(1, 1, 1); s.add(m); const gnd = new T.Mesh(new T.CircleGeometry(400, 24), new T.MeshBasicMaterial({ color: new T.Color(look.land[0] * 0.5, look.land[1] * 0.5, look.land[2] * 0.5) })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -2; s.add(gnd); if (env) env.dispose(); env = pm.fromScene(s, 0, 0.1, 1000); scene.environment = env.texture; scene.environmentIntensity = look.night ? 0.6 : 0.85; return look; }
const v = new T.Vector3();
export function frame(cam, x, y, z, t) { u.t.value = t; const d = u.sunD.value; sun.position.set(x + d.x * 120, y + d.y * 120, z + d.z * 120); sun.target.position.set(x, y, z); sun.target.updateMatrixWorld(); v.copy(d).transformDirection(cam.matrixWorldInverse); U.uSunV.value.copy(v); }
export const current = () => look, sunLight = () => sun;
