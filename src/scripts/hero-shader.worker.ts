// Renders the hero shader on an OffscreenCanvas, off the main thread, so
// context creation, compiling and every frame stay out of the page's way.

import { contextOptions, createLoop, createPainter } from './shader-core';

type Message =
  | { type: 'init'; canvas: OffscreenCanvas; w: number; h: number; still: boolean }
  | { type: 'size'; w: number; h: number }
  | { type: 'pointer'; x: number; y: number }
  | { type: 'run'; running: boolean };

// Typed locally: the webworker lib would leak worker globals into the
// page's types.
type WorkerScope = {
  postMessage(message: unknown): void;
  onmessage: ((event: MessageEvent<Message>) => void) | null;
  requestAnimationFrame?: (cb: (now: number) => void) => number;
};
const scope = self as unknown as WorkerScope;
const schedule = (cb: (now: number) => void) =>
  typeof scope.requestAnimationFrame === 'function'
    ? scope.requestAnimationFrame(cb)
    : setTimeout(() => cb(performance.now()), 16);

let loop: ReturnType<typeof createLoop> | null = null;
const early: Message[] = [];

scope.onmessage = ({ data }: MessageEvent<Message>) => {
  if (data.type === 'init') {
    const gl = data.canvas.getContext('webgl', contextOptions) as WebGLRenderingContext | null;
    if (!gl) return scope.postMessage('fail');
    createPainter(
      gl,
      (cb) => schedule(cb),
      (paint) => {
        if (!paint) return scope.postMessage('fail');
        loop = createLoop(paint, schedule);
        loop.set({ still: data.still });
        loop.size(data.w, data.h);
        loop.draw();
        early.splice(0).forEach(apply);
        scope.postMessage('ready');
      },
    );
    return;
  }
  if (!loop) early.push(data);
  else apply(data);
};

function apply(msg: Message) {
  if (!loop) return;
  if (msg.type === 'size') loop.size(msg.w, msg.h);
  else if (msg.type === 'pointer') loop.pointer(msg.x, msg.y);
  else if (msg.type === 'run') loop.set({ running: msg.running });
}
