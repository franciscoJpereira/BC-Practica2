import React, { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../ui/CountUp';
import vaultVideo from '../../assets/img/caja-fuerte-animada.webm';
import vaultPoster from '../../assets/img/caja-fuerte-animada.webp';

/** Momentos de la animación (en segundos) y lo que cuentan del producto. */
const MOMENTS = [
  { from: 0, label: 'El cliente deposita' },
  { from: 2.1, label: 'El contrato lo guarda' },
  { from: 4.0, label: 'El proveedor cobra' },
];

// Safari reproduce WebM pero sin transparencia: ahí se muestra la imagen fija.
const canPlayAlpha = () =>
  !prefersReducedMotion() && !/^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);

export const HeroVault: React.FC = () => {
  const video = useRef<HTMLVideoElement>(null);
  const [animated] = useState<boolean>(canPlayAlpha);
  const [moment, setMoment] = useState<number>(0);

  useEffect(() => {
    if (!animated) return;
    const timer = setInterval(() => {
      const t = video.current?.currentTime ?? 0;
      setMoment(MOMENTS.reduce((acc, m, i) => (t >= m.from ? i : acc), 0));
    }, 120);
    return () => clearInterval(timer);
  }, [animated]);

  return (
    <div className="relative">
      {animated ? (
        <video
          ref={video}
          src={vaultVideo}
          poster={vaultPoster}
          width={880}
          height={686}
          autoPlay
          muted
          loop
          playsInline
          aria-label="Unas monedas entran en una caja fuerte con un reloj en la puerta, pasa el tiempo y vuelven a salir"
          className="w-full"
        />
      ) : (
        <img src={vaultPoster} alt="Caja fuerte abierta con monedas" width={880} height={686} className="w-full" />
      )}
      <ol className="mx-auto -mt-2 flex max-w-xl justify-between gap-2 lg:-mt-6">
        {MOMENTS.map((m, i) => {
          const on = !animated || moment === i;
          return (
            <li
              key={m.label}
              className={`flex-1 rounded-full px-2 py-2 text-center text-xs font-bold transition-colors duration-300 sm:text-sm ${
                on ? 'bg-indigo-950 text-white' : 'text-indigo-900'
              }`}
            >
              {m.label}
            </li>
          );
        })}
      </ol>
    </div>
  );
};
