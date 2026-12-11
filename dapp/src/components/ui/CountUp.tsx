import React, { useEffect, useRef, useState } from 'react';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Muestra un número que cuenta hasta su valor. Solo presentación: el valor final es siempre el recibido. */
export const CountUp: React.FC<{ value: number; decimals?: number }> = ({ value, decimals = 0 }) => {
  const [shown, setShown] = useState<number>(prefersReducedMotion() ? value : 0);
  const from = useRef<number>(shown);

  useEffect(() => {
    if (prefersReducedMotion()) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / 900));
      const next = t === 1 ? value : start + (value - start) * (1 - Math.pow(1 - t, 4));
      from.current = next;
      setShown(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className="tabular-nums">{shown.toFixed(decimals)}</span>;
};
