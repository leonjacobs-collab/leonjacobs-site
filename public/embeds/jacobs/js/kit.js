// Shared pieces: renderer, light and fog, GLSL helpers, materials, geometry helpers.
const T = window.THREE;
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V = (x, y, z) => new T.Vector3(x, y, z);
if (T) T.ColorManagement.enabled = false;
const C = h => new T.Color(h);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// one light, one fog, shared by everything
const U = {
  uT: { value: 0 }, uFog: { value: C('#8aa') }, uFogD: { value: .01 }, uSun: { value: V(.4, .5, -.6).normalize() },
  uSunC: { value: C('#fff') }, uAmb: { value: C('#456') }, uTop: { value: C('#123') }, uInk: { value: C('#0a1f22') }
};

const GL = `
uniform float uT,uFogD; uniform vec3 uFog,uSun,uSunC,uAmb,uTop,uInk;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}
// an engraved line at every whole value of v, w = half width in pixels
float line(float v,float w){float f=fwidth(v)+1e-6;float d=abs(fract(v-.5)-.5)/f;return (1.-smoothstep(w-.6,w+.6,d))*(1.-smoothstep(.3,.62,f));}
vec3 fogged(vec3 c,float d){float f=1.-exp(-pow(d*uFogD,1.5));return mix(c,uFog,clamp(f,0.,1.));}
vec3 skyc(vec3 d){float h=max(d.y,0.);vec3 c=mix(uFog,uTop,pow(h,.55));float s=max(dot(d,uSun),0.);
  return c+uSunC*(pow(s,220.)*.9+pow(s,14.)*.22+pow(s,3.)*.08);}
`;
const mat = (o) => new T.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) }, fragmentShader: GL + o.fragmentShader });

// lit "engraved" material for solid things. Works for plain meshes and instanced ones.
function solid(o = {}) {
  return mat({
    vertexColors: true, side: o.side ?? T.FrontSide, uniforms: { uGlow: { value: o.glow ?? 0 }, uH: { value: o.hatch ?? 9 }, uFlat: { value: o.flat ?? 0 } },
    vertexShader: `varying vec3 vN,vW,vC,vL;
      void main(){vec4 p=vec4(position,1.);vec3 n=normal;vL=position;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
      #endif
      vC=color;
      #ifdef USE_INSTANCING_COLOR
        vC*=instanceColor;
      #endif
      vec4 w=modelMatrix*p;vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vN,vW,vC,vL;uniform float uGlow,uH,uFlat;
      void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
        float d=max(dot(n,uSun),0.),b=.5+.5*n.y;
        vec3 c=vC*(uAmb*(.55+.6*b)+uSunC*d*1.05);
        float sh=1.-clamp(d*1.2+b*.35,0.,1.);
        float h=line((vL.y+vL.x*.35)*uH,mix(.1,.95,sh))*smoothstep(.25,.7,sh);
        c=mix(c,c*.45,h*.6*(1.-uFlat));
        vec3 v=normalize(cameraPosition-vW);
        c+=uSunC*pow(1.-max(dot(n,v),0.),4.)*.22*max(dot(-v,uSun),0.);
        c+=vC*uGlow;
        gl_FragColor=vec4(fogged(c,length(cameraPosition-vW)),1.);}`
  });
}

// merge coloured parts into one geometry
function paint(g, col, m) {
  g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count, a = new Float32Array(n * 3), c = C(col);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
}
function merge(list) {
  const n = list.reduce((s, g) => s + g.attributes.position.count, 0), out = new T.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const a = new Float32Array(n * 3); let o = 0;
    for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new T.BufferAttribute(a, 3));
  }
  return out;
}
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
const rod = (a, b, r0, r1, col, seg = 6) => {
  const d = b.clone().sub(a), g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1);
  const q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  return paint(g, col, new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, V(1, 1, 1)));
};

// files
let got = 0, want = 0;
async function pixels(url) {
  want++; const b = await (await fetch(url)).blob(), im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(b));
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), t = new T.DataTexture(new Uint8Array(d.data.buffer), c.width, c.height, T.RGBAFormat);
  t.flipY = false; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  got++; return { t, w: c.width, h: c.height, d: d.data };
}
const at = (P, u, v, k) => { // bilinear, v from the top
  const x = clamp(u) * (P.w - 1), y = clamp(v) * (P.h - 1), i = Math.min(P.w - 2, x | 0), j = Math.min(P.h - 2, y | 0), f = x - i, g = y - j, q = (a, b) => P.d[(b * P.w + a) * 4 + k] / 255;
  return mix(mix(q(i, j), q(i + 1, j), f), mix(q(i, j + 1), q(i + 1, j + 1), f), g);
};
