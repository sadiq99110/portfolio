"use client";

import { useEffect, useRef } from "react";

// The fixed 3D canvas behind the page. Three.js loads after the text, so the page is
// readable straight away, and stays readable if WebGL is not available.
export default function Studio() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const abort = new AbortController();
    let stop: (() => void) | undefined;
    import("../lib/studio")
      .then(({ startStudio }) => (abort.signal.aborted ? undefined : startStudio(canvas.current!, abort.signal)))
      .then((cleanup) => {
        if (abort.signal.aborted) cleanup?.();
        else stop = cleanup;
      })
      .catch(console.error);
    return () => {
      abort.abort();
      stop?.();
    };
  }, []);

  return (
    <>
      <canvas id="gl" ref={canvas} aria-hidden="true" />
      <div id="scrim" />
    </>
  );
}
