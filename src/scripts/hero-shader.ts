// The contour field behind the hero. Rendered in a worker on an OffscreenCanvas
// where the browser supports it, otherwise on the main thread. Renders at
// 0.75 of CSS pixels (DPR capped at 1.5), pauses off screen or in a hidden
// tab, and draws one still frame for reduced motion or Save-Data. If WebGL is
// missing, software-only, or fails to compile, the canvas is removed and the
// CSS gradient behind it shows instead.

import { reduceMotion, saveData } from './motion';
import { bufferSize, contextOptions, createLoop, createPainter } from './shader-core';

type Control = {
  size(w: number, h: number): void;
  pointer(x: number, y: number): void;
  run(running: boolean): void;
};

const canvas = document.querySelector<HTMLCanvasElement>('.hero-gl');

function inWorker(cv: HTMLCanvasElement, still: boolean, onReady: (c: Control) => void, onFail: () => void) {
  const worker = new Worker(new URL('./hero-shader.worker.ts', import.meta.url), { type: 'module' });
  const fail = () => {
    worker.terminate();
    onFail();
  };
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    if (data === 'fail') return fail();
    if (data === 'ready')
      onReady({
        size: (w, h) => worker.postMessage({ type: 'size', w, h }),
        pointer: (x, y) => worker.postMessage({ type: 'pointer', x, y }),
        run: (running) => worker.postMessage({ type: 'run', running }),
      });
  };
  const offscreen = cv.transferControlToOffscreen();
  const { w, h } = bufferSize(cv.clientWidth, cv.clientHeight, devicePixelRatio);
  worker.postMessage({ type: 'init', canvas: offscreen, w, h, still }, [offscreen]);
}

function onMainThread(
  cv: HTMLCanvasElement,
  still: boolean,
  onReady: (c: Control) => void,
  onFail: () => void,
) {
  const gl = (() => {
    try {
      return cv.getContext('webgl', contextOptions);
    } catch {
      return null;
    }
  })();
  if (!gl) return onFail();
  const schedule = (cb: (now: number) => void) => requestAnimationFrame(cb);
  createPainter(
    gl,
    (cb) => requestAnimationFrame(() => cb()),
    (paint) => {
      if (!paint) return onFail();
      const loop = createLoop(paint, schedule);
      loop.set({ still });
      const { w, h } = bufferSize(cv.clientWidth, cv.clientHeight, devicePixelRatio);
      loop.size(w, h);
      onReady({ size: loop.size, pointer: loop.pointer, run: (running) => loop.set({ running }) });
    },
  );
}

function start(cv: HTMLCanvasElement) {
  const still = reduceMotion() || saveData();
  const ready = (control: Control) => {
    cv.classList.add('on');
    const resize = () => {
      const { w, h } = bufferSize(cv.clientWidth, cv.clientHeight, devicePixelRatio);
      control.size(w, h);
    };
    if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(cv);
    else addEventListener('resize', resize);
    if (still) return;

    addEventListener(
      'pointermove',
      (e) => {
        const r = cv.getBoundingClientRect();
        if (e.clientY > r.bottom) return;
        control.pointer(
          (e.clientX - r.left - r.width / 2) / r.height,
          (r.height / 2 - (e.clientY - r.top)) / r.height,
        );
      },
      { passive: true },
    );
    let visible = true;
    const update = () => control.run(visible && !document.hidden);
    new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      update();
    }).observe(cv);
    document.addEventListener('visibilitychange', update);
    update();
  };
  const fail = () => cv.remove();

  if ('transferControlToOffscreen' in cv && typeof Worker === 'function') inWorker(cv, still, ready, fail);
  else onMainThread(cv, still, ready, fail);
}

if (canvas) start(canvas);
