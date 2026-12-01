// "Contour field" shader, shared by the worker and the main-thread fallback.
// Hairline contour lines, like a topographic map, drawn through a slowly
// drifting noise field in pale blue on deep Real Madrid royal blue. They wrap around a gold eclipse
// halo top right, and the pointer is a gravity well that pulls the lines into
// rings around it. Every fifth line is a little brighter, as on a survey map.
// The lines fade out low down so the name reads.

export const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
export const FRAG = `#extension GL_OES_standard_derivatives : enable
precision mediump float;
uniform vec2 R;uniform float T;uniform vec2 M;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}
float field(vec2 p,vec2 H){
vec2 q=p*1.3+vec2(T*.013,-T*.009);
float v=n(q)*.62+n(q*2.07+3.7)*.26+n(q*4.3-1.3)*.12;
vec2 d=p-M-.06*vec2(sin(T*.31),cos(T*.23));v+=(.5+.08*sin(T*.5))*exp(-dot(d,d)*8.);
v+=.42*smoothstep(.8,0.,length(p-H));
return v;}
void main(){
vec2 uv=gl_FragCoord.xy/R;vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
vec2 H=vec2(min(.48,.5*R.x/R.y-.14),.25);
vec3 gun=vec3(.055,.11,.33),deep=vec3(.02,.04,.14),nardo=vec3(.431,.443,.455),gold=vec3(.831,.686,.216);
float r=length(p-H);
vec3 c=mix(deep,gun,smoothstep(-.1,.95,uv.y));
c+=nardo*.16*smoothstep(1.1,0.,r);
float v=field(p,H)*24.;
float w=fwidth(v);
float d=abs(fract(v+.5)-.5);
float line=1.-smoothstep(0.,w*1.25,d);
float major=1.-step(.5,mod(floor(v+.5),5.));
vec3 ink=mix(vec3(.5,.58,.85),gold,smoothstep(.5,.12,r)*.75);
float fade=.12+.88*smoothstep(.02,.62,uv.y);
c=mix(c,ink,line*(.1+.22*major)*fade);
float rw=fwidth(r);
c=mix(c,gold,(1.-smoothstep(0.,rw*1.6,abs(r-.18)))*.55);
c+=gold*(exp(-pow((r-.18)*16.,2.))*.06+exp(-r*r*9.)*.04);
c*=1.-.06*smoothstep(.2,0.,r);
c*=mix(.74,1.,smoothstep(0.,.6,uv.y));
c+=(h(gl_FragCoord.xy+fract(T))-.5)*.016;
gl_FragColor=vec4(c,1.);}`;

export const SCALE = 0.75;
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
  // Needed for fwidth(), which keeps the hairlines one pixel wide at any zoom.
  gl.getExtension('OES_standard_derivatives');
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
  const ptr = { x: -0.35, y: 0.08, tx: -0.35, ty: 0.08 };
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
