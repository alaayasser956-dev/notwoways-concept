// A sneaker built from its own product photographs: the shape comes from the silhouettes,
// and the photos (both sides, front, back, top) are projected back on to it.
import * as T from '../vendor/three.module.min.js';
import { META, SHAPES } from './shapes.js';
const loader = new T.TextureLoader;
const VERT = `varying vec3 vP,vN,vW;varying vec3 vV;void main(){vP=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;varying vec3 vP,vN,vW,vV;uniform sampler2D a,b,f,r,t,s;uniform float hs;uniform float H,W,lift,fade;uniform vec4 o;uniform vec3 key,sole;
vec3 L(vec3 c){return pow(c,vec3(2.2));}
void main(){vec3 n=normalize(vN);float x=vP.x+.5,z=vP.y/H,y=.5-vP.z/W;
  vec2 ua=vec2(x,z),ub=vec2(1.-x,z),uf=vec2(y,z),ur=vec2(1.-y,z),ut=vec2(x,y);
  float hole=1.-smoothstep(.55,1.05,pow((x-o.x)/o.y,2.)+pow((y-.5)*2./(o.z*1.05),2.));float deep=hole*smoothstep(.10,.0,z-o.w-.12);
  float wa=pow(max(n.z,0.),5.)*(1.-hole),wb=pow(max(-n.z,0.),5.)*(1.-hole);
  float wf=pow(max(n.x,0.),9.)*1.6*smoothstep(.86,.97,x)*smoothstep(.62,.4,z)*(1.-hole),wr=pow(max(-n.x,0.),7.)*1.6*smoothstep(.12,.03,x)*(1.-hole),wt=pow(max(n.y+.05,0.),8.)*1.6*smoothstep(.2,.4,z)+hole,wd=pow(max(-n.y,0.),6.);
  vec3 c=L(texture2D(a,ua).rgb)*wa+L(texture2D(b,ub).rgb)*wb+L(texture2D(f,uf).rgb)*wf+L(texture2D(r,ur).rgb)*wr+L(texture2D(t,ut).rgb)*wt+mix(sole,L(texture2D(s,vec2(x,1.-y)).rgb)*2.2,hs)*wd;
  c/=wa+wb+wf+wr+wt+wd+1e-4;
  vec3 N=normalize(vW),V=normalize(vV);float d=dot(N,normalize(key))*.5+.5,rim=pow(1.-max(dot(N,V),0.),3.);
  c*=mix(.74,1.14,d);c*=1.-.55*deep;c+=rim*(.05+.16*lift)*smoothstep(-.2,.6,N.y+.4);
  gl_FragColor=vec4(pow(c,vec3(1./2.2)),fade);}`;
export async function shoe(id, { small = false } = {}) {
  const m = META[id], q = new Int16Array(Uint8Array.from(atob(SHAPES[id]), c => c.charCodeAt(0)).buffer), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 30000;
  const g = new T.BufferGeometry, ix = [], { nx, nv } = m; for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nv; j++) { const A = i * nv + j, B = i * nv + (j + 1) % nv, C = A + nv, D = B + nv; ix.push(A, B, C, B, D, C); }
  const pos = [...p]; for (const i of [0, nx - 1]) { const c = [0, 0, 0]; for (let j = 0; j < nv; j++) for (let k = 0; k < 3; k++) c[k] += p[(i * nv + j) * 3 + k] / nv; const n = pos.length / 3; pos.push(...c); for (let j = 0; j < nv; j++) { const A = i * nv + j, B = i * nv + (j + 1) % nv; i ? ix.push(A, B, n) : ix.push(B, A, n); } }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  const tex = {}; await Promise.all([...(m.sole ? 'abfrts' : 'abfrt')].map(async k => { const t = tex[k] = await loader.loadAsync(`media/shoes/${id}-${k}.webp`); t.anisotropy = 8; t.colorSpace = T.NoColorSpace; }));
  tex.s ||= tex.t; const mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide, uniforms: { ...Object.fromEntries(Object.entries(tex).map(([k, v]) => [k, { value: v }])), hs: { value: m.sole ? 1 : 0 }, H: { value: m.h }, W: { value: m.w }, o: { value: new T.Vector4(...m.o) }, lift: { value: 0 }, fade: { value: 1 }, key: { value: new T.Vector3(.4, 1, .6) }, sole: { value: new T.Color(.02, .02, .02) } } });
  const mesh = new T.Mesh(g, mat); mesh.userData = m; return mesh;
}
