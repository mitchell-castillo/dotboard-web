import { useEffect, useRef, type ReactNode } from 'react';

type Pan = { pointerId: number; x: number; y: number; left: number; top: number };

export default function BoardCanvas({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = ref.current!;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let pan: Pan | null = null;

    function finish() {
      if (!pan) return;
      const { pointerId } = pan;
      pan = null;
      viewport.removeAttribute('data-panning');
      if (viewport.hasPointerCapture(pointerId)) viewport.releasePointerCapture(pointerId);
    }

    function start(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || event.button !== 1 || event.buttons !== 4) return;
      // Preserve native middle-click navigation on actual links.
      if (event.target instanceof Element && event.target.closest('a[href]')) return;
      event.preventDefault();
      viewport.setPointerCapture(event.pointerId);
      pan = { pointerId: event.pointerId, x: event.clientX, y: event.clientY,
        left: viewport.scrollLeft, top: window.scrollY };
      viewport.setAttribute('data-panning', '');
    }

    function move(event: PointerEvent) {
      if (!pan || pan.pointerId !== event.pointerId) return;
      if (!(event.buttons & 4)) { finish(); return; }
      viewport.scrollLeft = pan.left + pan.x - event.clientX;
      window.scrollTo({ top: pan.top + pan.y - event.clientY, behavior: 'instant' });
    }

    function stop(event: PointerEvent) {
      if (pan?.pointerId === event.pointerId) finish();
    }

    viewport.addEventListener('pointerdown', start, { ...options, capture: true });
    viewport.addEventListener('pointermove', move, options);
    viewport.addEventListener('pointerup', stop, options);
    viewport.addEventListener('pointercancel', stop, options);
    viewport.addEventListener('lostpointercapture', stop, options);
    window.addEventListener('blur', finish, options);
    return () => { listeners.abort(); finish(); };
  }, []);

  return <div ref={ref} className="kanban" role="region" aria-label="Columnas del tablero" tabIndex={0}>
    {children}
  </div>;
}
