// "Nardo paint" shader, shared by the worker and the main-thread fallback.
// Domain-warped fbm gives a metallic normal; the pointer is the light, with a
// silver specular and a faint gold tint, a royal glow bottom-left, a darker
// bottom edge for text contrast, and a little grain. GLSL ported as-is.

export const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
export const FRAG = `precision mediump float;
uniform vec2 R;uniform float T;uniform vec2 M;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float field(vec2 p,vec2 q,float t){return fbm(p*1.1+q*1.7+vec2(t*.6,-t*.4));}
void main(){
vec2 uv=gl_FragCoord.xy/R;vec2 p=(gl_FragCoord.xy-.5*R)/R.y;float t=T*.035;
vec2 q=vec2(fbm(p*1.3+t),fbm(p*1.3-t+3.1));
float f=field(p,q,t),fx=field(p+vec2(.012,0.),q,t),fy=field(p+vec2(0.,.012),q,t);
vec3 N=normalize(vec3((f-fx)*16.,(f-fy)*16.,1.));
vec3 L=normalize(vec3(M-p,.85));
float d=max(dot(N,L),0.);float s=pow(max(dot(reflect(-L,N),vec3(0.,0.,1.)),0.),26.);
vec3 nardo=vec3(.431,.443,.455),gun=vec3(.157,.196,.227),gold=vec3(.996,.745,.063),royal=vec3(0.,.322,.624);
vec3 c=mix(gun,nardo,smoothstep(.22,.72,f))*(.74+.36*d);
c+=s*mix(vec3(.92,.94,.96),gold,.22)*.26;
c+=royal*.26*smoothstep(1.15,0.,length(p-vec2(-.95,-.6)));
c+=gold*.035*smoothstep(.7,0.,length(p-M));
c*=mix(.74,1.,smoothstep(0.,.7,uv.y));
c+=(h(gl_FragCoord.xy+fract(T))-.5)*.022;
gl_FragColor=vec4(c,1.);}`;

export const SCALE = 0.55;
export const MAX_DPR = 1.5;
export const STILL_T = 14;

export type GL = WebGLRenderingContext;
export type Painter = (frame: { w: number; h: number; t: number; mx: number; my: number }) => void;

export const contextOptions: WebGLContextAttributes = {
  antialias: false,
  alpha: false,
  depth: false,
  powerPreference: 'low-power',
  // No GPU (software rendering): skip the shader and keep the CSS gradient.
  // An animated fbm field on the CPU would block everything else.
  failIfMajorPerformanceCaveat: true,
};

/**
 * Compiles and links the program, then calls back with a painter, or with
 * null if it fails. With KHR_parallel_shader_compile the driver compiles off
 * the calling thread; poll once a frame instead of blocking on LINK_STATUS.
 */
export function createPainter(
  gl: GL,
  nextFrame: (cb: () => void) => void,
  done: (p: Painter | null) => void,
) {
  const compile = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;

  const finish = () => {
    if (parallel && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) return nextFrame(finish);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return done(null);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, 'R');
    const uT = gl.getUniformLocation(prog, 'T');
    const uM = gl.getUniformLocation(prog, 'M');
    done(({ w, h, t, mx, my }) => {
      const canvas = gl.canvas;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uR, w, h);
      gl.uniform1f(uT, t);
      gl.uniform2f(uM, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
  };
  finish();
}

/** Drawing-buffer size for a canvas of the given CSS size. */
export const bufferSize = (cssW: number, cssH: number, dpr: number) => {
  const d = Math.min(dpr || 1, MAX_DPR) * SCALE;
  return { w: Math.max(1, Math.round(cssW * d)), h: Math.max(1, Math.round(cssH * d)) };
};

/**
 * The animation loop: eases the light towards the pointer, runs only while
 * `running`, and draws one still frame when `still` is set.
 */
export function createLoop(paint: Painter, schedule: (cb: (now: number) => void) => unknown) {
  const ptr = { x: 0.45, y: 0.25, tx: 0.45, ty: 0.25 };
  const size = { w: 1, h: 1 };
  let running = false;
  let still = false;
  let pending = false;
  const t0 = performance.now();

  const draw = (now: number) => {
    ptr.x += (ptr.tx - ptr.x) * 0.05;
    ptr.y += (ptr.ty - ptr.y) * 0.05;
    paint({ ...size, t: still ? STILL_T : (now - t0) / 1000 + STILL_T, mx: ptr.x, my: ptr.y });
  };
  const tick = (now: number) => {
    pending = false;
    draw(now);
    if (running && !still) wake();
  };
  const wake = () => {
    if (pending) return;
    pending = true;
    schedule(tick);
  };

  return {
    size(w: number, h: number) {
      size.w = w;
      size.h = h;
      if (still || !running) draw(performance.now());
    },
    pointer(x: number, y: number) {
      ptr.tx = x;
      ptr.ty = y;
    },
    set(next: { running?: boolean; still?: boolean }) {
      if (next.still !== undefined) still = next.still;
      if (next.running !== undefined) running = next.running;
      if (running && !still) wake();
    },
    draw: () => draw(performance.now()),
  };
}
