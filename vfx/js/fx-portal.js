// 5 포털: 세로로 찢어지고(0.35) 튕기듯 벌어지며(0.75~1.35), 안쪽에 해 지는 사막이 보인다. 6.3초에 빨려들며 닫힌다.
import { THREE, V, rng, clamp, lin, ss, mix, outCubic, outExpo, outBack, pulse, fxMat, mesh, VS, FV, particles, L, U } from './core.js';
const TAU = 6.28318, CY = 2.02, R = 1.72, SHUT = 6.45;
export function build(scene, ctx) {
  const G = new THREE.Group(); scene.add(G); const u = { uO: { value: 0 }, uX: { value: 1 }, uI: { value: 1 }, uE: { value: 1 } };
  const EDGE = `uniform float uO,uX,uI,uE;float ring(vec2 p,out float a){a=atan(p.y,p.x);float n=texture2D(uN,vec2(a*.9549,uTime*.13)).r*.6+texture2D(uN,vec2(a*1.9099-uTime*.21,.4+uTime*.1)).r*.4;return length(p)-uO*(1.+(n-.5)*.075);}`;
  const inside = mesh(new THREE.PlaneGeometry(5, 5), fxMat(u, VS, FV + EDGE + /* glsl */`
    float hgt(vec2 p){vec2 w=vec2(sin(p.y*.07)+.5*sin(p.y*.19+1.),sin(p.x*.09+2.));float a=1.-abs(sin(p.x*.085+p.y*.05+w.x));float b=1.-abs(sin(p.x*.06-p.y*.17+w.y*1.2+1.));return a*a*3.6+pw(b,1.6)*2.2+.35*sin(p.x*.4+w.x*3.)*sin(p.y*.33);}
    void main(){vec2 p=vL.xy;p.x/=uX;float a;float d=ring(p,a);if(d>.0)discard;vec3 rd=normalize(vW-cameraPosition);
      float edge=smoothstep(-.42,0.,d);float n=texture2D(uN,p*.3+vec2(uTime*.05,-uTime*.07)).r-.5;rd=normalize(rd+vec3(p*edge*.35+n*.05*edge,0.));
      vec3 ro=vec3(vL.x*1.4+31.,7.6+vL.y*1.2,42.+uTime*.35);if(rd.z>0.){rd.z=-rd.z;rd.x=-rd.x;}
      vec3 sun=normalize(vec3(.20,.075,-1.));float s=sat(dot(rd,sun));float y=max(rd.y,0.);
      vec3 sky=mix(vec3(1.35,.58,.24),vec3(.10,.24,.52),pw(sat(y*2.6),.55));sky+=vec3(1.3,.55,.18)*pw(s,7.)*.75+vec3(2.,1.1,.5)*pw(s,90.)+vec3(9.,6.5,3.8)*smoothstep(.9988,.9993,s);
      vec2 cu=rd.xz/(rd.y+.16)*.09;float cl=smoothstep(.46,.80,texture2D(uN,cu*vec2(.6,1.7)+uTime*.002).r*.7+texture2D(uN,cu*vec2(2.,4.)).r*.3);sky=mix(sky,vec3(1.5,.70,.42)*(.7+pw(s,4.)*1.5),cl*sat(rd.y*7.)*.8);
      float m1=texture2D(uN,vec2(rd.x/abs(rd.z)*.35+.2,.37)).r*.15+texture2D(uN,vec2(rd.x/abs(rd.z)*1.6,.11)).r*.03-.045;sky=mix(sky,vec3(.62,.30,.26)+vec3(.7,.3,.1)*pw(s,5.),smoothstep(.003,-.003,rd.y-m1));
      vec3 c=sky;float t=.5,pt=0.;bool hit=false;for(int i=0;i<56;i++){vec3 q=ro+rd*t;float h=q.y-hgt(q.xz);if(h<.004*t){hit=true;break;}pt=t;t+=max(h*.55,.05+.006*t);if(t>140.)break;}
      if(hit){for(int i=0;i<5;i++){float m=(pt+t)*.5;vec3 q=ro+rd*m;if(q.y<hgt(q.xz))t=m;else pt=m;}vec3 q=ro+rd*t;float e=.05+.004*t;vec3 N=normalize(vec3(hgt(q.xz-vec2(e,0.))-hgt(q.xz+vec2(e,0.)),2.*e,hgt(q.xz-vec2(0.,e))-hgt(q.xz+vec2(0.,e))));
        float rp=sin(q.x*5.+q.z*2.+texture2D(uN,q.xz*.03).r*22.)*.5+.5;float sh=1.;for(int i=1;i<9;i++){vec3 w=q+vec3(.82,.30,-.46)*float(i)*.7;sh=min(sh,sat(1.+(w.y-hgt(w.xz))*1.8));}
        float df=sat(dot(N,normalize(vec3(.80,.30,-.45))));c=vec3(.80,.42,.20)*(.92+.12*rp*exp(-t*.06))*(vec3(.24,.27,.42)+vec3(3.4,1.75,.80)*df*sh*1.5);c+=vec3(2.,1.1,.5)*pw(sat(dot(reflect(rd,N),sun)),14.)*.12*sh;c=mix(c,vec3(.95,.42,.24)+vec3(1.1,.45,.1)*pw(s,6.),1.-exp(-t*.0085));}
      c=pow(max(c,0.),vec3(1.25))*.52;vec3 vi=vec3(.55,.12,1.);c=mix(c,vi*1.6,edge*edge*.75);c+=vi*exp(d*24.)*2.2;float op=smoothstep(.0,-.05,d);gl_FragColor=vec4(c*uE*op,op);}`, { side: THREE.DoubleSide }), 11); inside.position.y = CY; G.add(inside);
  const rim = mesh(new THREE.PlaneGeometry(9, 9), fxMat(u, VS, FV + EDGE + /* glsl */`void main(){vec2 p=vL.xy;p.x/=max(uX,.03);float a;float d=ring(p,a);float r=length(p);d*=mix(uX,1.,abs(sin(a)));
      float w=texture2D(uN,vec2(a*.9549*1.+r*.22-uTime*.34,r*.32-uTime*.30)).b;float w2=texture2D(uN,vec2(a*1.9099-r*.4-uTime*.55,r*.55+uTime*.12)).b;float f=pw(w*.62+w2*.5,3.);
      float out1=d>0.?exp(-d*2.9):exp(d*9.);vec3 c=vec3(.42,.08,1.)*f*out1*4.2+vec3(1.,.16,.72)*pw(w2,4.)*(d>0.?exp(-d*5.):exp(d*14.))*3.4;
      c+=vec3(.95,.70,1.)*exp(-abs(d)*46.)*(.8+4.*w*w)*1.3+vec3(.45,.10,1.)*exp(-abs(d)*7.)*.55;gl_FragColor=vec4(c*uI*smoothstep(4.4,3.,r)*soft(vZ,.25),0.);}`, { side: THREE.DoubleSide }), 17); rim.position.y = CY; G.add(rim);
  const wp = mesh(new THREE.PlaneGeometry(9, 9), fxMat(u, VS, FV + EDGE + `void main(){vec2 p=vL.xy;p.x/=max(uX,.03);float a;float d=ring(p,a);float k=(d>0.?exp(-d*1.9):0.)*smoothstep(4.4,3.,length(p));float n=texture2D(uN,vec2(a*.9549,length(p)*.3-uTime*.5)).r-.5;vec2 q=normalize(p+1e-4);gl_FragColor=vec4((-q*.035+vec2(-q.y,q.x)*(.022+n*.05))*k*uI,0.,0.);}`, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 2, L.WARP); wp.position.y = CY; G.add(wp);
  const tear = mesh(new THREE.PlaneGeometry(1, 1), fxMat({ uI: { value: 0 } }, VS, FV + `uniform float uI;void main(){vec2 p=vUv*2.-1.;p.x+=(texture2D(uN,vec2(p.y*.45,uTime*.9)).r-.5)*.30*(1.-abs(p.y));float w=pw(1.-abs(p.y),.8);float x=abs(p.x);gl_FragColor=vec4((vec3(1.,.85,1.)*smoothstep(.05*w,.0,x)*7.+vec3(.55,.14,1.)*exp(-x*13./max(w,.05))*2.4)*w*uI,0.);}`, { side: THREE.DoubleSide }), 18); tear.position.set(0, CY, .02); G.add(tear);
  // 테두리에서 접선으로 튀는 불꽃
  const spin = particles('spark', ctx.small ? 2200 : 5200, (i, r) => { const b = .8 + r() * 5.55, o = outBack(lin(.75, 1.35, b), 2.2) * R, a = r() * TAU, s = 2.2 + r() ** 2 * 6.5; return { p: [Math.cos(a) * o, CY + Math.sin(a) * o, (r() - .5) * .1], v: [-Math.sin(a) * s + Math.cos(a) * s * .32, Math.cos(a) * s + Math.sin(a) * s * .32, (r() - .42) * 2.4], b, l: .35 + r() ** 2 * 1.2, s: .007 + r() * .010, d: 1.3, g: 6, st: .034, c: r() < .3 ? [1, .75, 1] : r() < .5 ? [1, .22, .70] : [.58, .22, 1] }; }, { I: 9, turb: .12 });
  const openS = particles('spark', 620, (i, r) => { const a = r() * TAU, s = 4 + r() * 13; return { p: [Math.cos(a) * .5, CY + Math.sin(a) * .9, 0], v: [Math.cos(a) * s, Math.sin(a) * s, (r() - .5) * 5], b: .78 + r() * .06, l: .35 + r() * .9, s: .008 + r() * .010, d: 2.2, g: 5, st: .032, c: r() < .3 ? [1, .85, 1] : [.6, .25, 1] }; }, { I: 7 });
  const sand = particles('ember', 620, (i, r) => { const a = r() * TAU, d = Math.sqrt(r()) * 1.45; return { p: [Math.cos(a) * d, CY + Math.sin(a) * d, .05], v: [(r() - .5) * 1.4 + Math.cos(a) * .4, (r() - .5) * .9, 1.6 + r() * 3.6], b: 1.05 + r() * 4.7, l: 1.4 + r() * 1.9, s: .011 + r() * .017, d: .7, g: .28, c: [1, .62, .28] }; }, { I: 3.2, turb: .35 });
  const suck = particles('gather', 620, (i, r) => { const a = r() * TAU, d = 2.4 + r() * 3.6, b = 5.5 + r() * .55; return { p: [Math.cos(a) * d, Math.max(.05, CY + Math.sin(a) * d * .8), (r() - .4) * 3.5], b, l: Math.max(.2, Math.min(SHUT - b, .4 + r() * .4)), s: .008 + r() * .009, st: .035, w: .4, c: r() < .4 ? [1, .6, .3] : [.62, .25, 1] }; }, { center: V(0, CY, 0), I: 6 });
  const snap = particles('spark', 420, (i, r) => { const a = r() * TAU, s = 3 + r() * 13; return { p: [0, CY, 0], v: [Math.cos(a) * s, Math.sin(a) * s, (r() - .5) * 6], b: SHUT + r() * .02, l: .3 + r() * .8, s: .008 + r() * .010, d: 2.4, g: 5, st: .03, c: r() < .4 ? [1, .9, 1] : [.62, .25, 1] }; }, { I: 8 });
  const last = particles('ember', 150, (i, r) => ({ p: [(r() - .5) * 2, CY + (r() - .5) * 2, (r() - .5)], v: [(r() - .5) * 1.5, .3, (r() - .5) * 1.5], b: SHUT + r() * .1, l: 1 + r() * 1.4, s: .012 + r() * .016, d: 1.2, g: .15, c: [.62, .3, 1] }), { I: 4, turb: .4 });
  const parts = [spin, openS, sand, suck, snap, last]; parts.forEach(p => G.add(p));
  // 저쪽 햇빛이 바닥에 떨어진 자리
  const spill = mesh(new THREE.PlaneGeometry(8, 7).rotateX(-Math.PI / 2), fxMat({ uI: { value: 0 } }, VS, FV + `uniform float uI;void main(){float z=vL.z+3.5;float w=1.05+z*.30;float x=abs(vL.x+z*.16)/w;float i=smoothstep(1.,.45,x)*exp(-z*.55)*smoothstep(0.,.25,z);float n=texture2D(uN,vL.xz*.16+vec2(uTime*.03,0.)).r;gl_FragColor=vec4(vec3(1.,.52,.20)*i*uI*(.6+n*.8),0.);}`), 6); spill.position.set(0, .03, 3.5); G.add(spill);
  return {
    group: G, dur: 7.8, warm: [.09, .4, .8],
    cam: [[0, { yaw: .42, pitch: .10, dist: 8.2, y: 1.85 }], [1.2, { yaw: .34, pitch: .10, dist: 7.9, y: 1.9 }], [6.2, { yaw: -.36, pitch: .085, dist: 6.5, y: 1.95 }], [7.8, { yaw: -.44, pitch: .10, dist: 7.6, y: 1.8 }]],
    set(t, S) {
      const op = outBack(lin(.75, 1.4, t), 2.4), cl = lin(5.95, SHUT, t) ** 2.6, o = R * op * (1 - cl), on = t > .75 && t < SHUT; u.uO.value = Math.max(.001, o + (on ? .012 * Math.sin(t * 5) : 0)); u.uX.value = Math.max(.03, outBack(lin(.75, 1.2, t), 1.6)); u.uI.value = (1 + 2.2 * pulse(t, .78, .16) + 1.4 * cl) * (on ? 1 : 0); u.uE.value = 1 + 1.6 * pulse(t, .85, .3);
      inside.visible = rim.visible = wp.visible = on; tear.visible = t > .08 && t < 1.0; tear.scale.set(1.1, 4.3 * outExpo(lin(.1, .55, t)), 1); tear.material.uniforms.uI.value = (.35 + .65 * lin(.1, .75, t)) * (1 - lin(.78, .98, t)) * (.8 + .2 * Math.sin(t * 80)); parts.forEach(p => p.set(t));
      const f = clamp(o / R), wm = ss(.9, 1.5, t); spill.visible = on; spill.material.uniforms.uI.value = .42 * f * f;
      S.key.set(0, CY - .2, .85, mix(.6, 1, wm), mix(.25, .55, wm), mix(1, .36, wm), (t < .75 ? 14 * lin(.1, .7, t) : 0) + (on ? 40 * f * f + 120 * pulse(t, .78, .14) : 0) + 130 * pulse(t, SHUT, .10));
      S.key2.set(0, CY, -.7, .5, .18, 1, on ? 26 * f + 30 * cl : 0);
      S.dim = 1 - .25 * ss(.2, .72, t) * (t < .75 ? 1 : 0); S.shake = .10 * lin(.1, .75, t) * (t < .75 ? 1 : 0) + .75 * pulse(t, .77, .2) + .07 * (on ? 1 : 0) + .22 * cl * (on ? 1 : 0) + .6 * pulse(t, SHUT, .14); S.flash = [.7, .5, 1, .32 * pulse(t, .78, .06) + .32 * pulse(t, SHUT, .05)]; S.ca = .02 * pulse(t, .78, .2) + .02 * pulse(t, SHUT, .15); S.warp = true;
      if (t < SHUT) S.ring(t - .78, 12, .8, [.6, .25, 1], CY); else S.ring(t - SHUT, 9, .7, [.6, .25, 1], CY);
    },
  };
}
