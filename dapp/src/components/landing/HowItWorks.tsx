import React, { useEffect, useRef, useState } from 'react';
import contractImg from '../../assets/img/contrato.webp';
import safeImg from '../../assets/img/caja-fuerte.webp';
import deliveryImg from '../../assets/img/entrega.webp';
import coinsImg from '../../assets/img/monedas.webp';
import coinImg from '../../assets/img/moneda.webp';

const STEPS = [
  { img: contractImg, title: 'Acuerdan', text: 'Importe, plazo y documento del servicio quedan registrados y nadie puede cambiarlos a escondidas.' },
  { img: safeImg, title: 'El cliente deposita', text: 'El dinero pasa al contrato inteligente. El proveedor ve que está ahí antes de terminar el trabajo.' },
  { img: deliveryImg, title: 'El proveedor entrega', text: 'Sube su trabajo y el cliente lo revisa. Puede aprobarlo entero o solo una parte.' },
  { img: coinsImg, title: 'El proveedor cobra', text: 'Al aprobarse la entrega, o al cumplirse el plazo si no hay una disputa abierta.' },
];

/** Los cuatro pasos. La moneda recorre el camino según avanza el scroll. */
export const HowItWorks: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState<number>(0);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const vh = window.innerHeight;
      // 0 cuando la fila asoma por abajo; 1 cuando su centro pasa el 42 % de la pantalla
      const start = vh * 0.95;
      const end = vh * 0.42 - box.height / 2;
      setProgress(Math.min(1, Math.max(0, (start - box.top) / (start - end))));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <section id="como-funciona" className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
        <h2 className="max-w-3xl text-4xl font-extrabold leading-[1.02] sm:text-6xl">
          De la firma al cobro en cuatro pasos
        </h2>

        <div ref={ref} className="relative mt-12">
          {/* Camino de la moneda (escritorio) */}
          <div className="absolute left-[12.5%] right-[12.5%] top-[17.5rem] hidden lg:block" aria-hidden="true">
            <div className="h-2 rounded-full bg-indigo-100" />
            <div
              className="absolute inset-y-0 left-0 h-2 rounded-full bg-mango-400"
              style={{ width: `${progress * 100}%` }}
            />
            <img
              src={coinImg}
              alt=""
              className="absolute top-1/2 w-16"
              style={{ left: `${progress * 100}%`, transform: `translate(-50%,-50%) rotate(${progress * 900}deg)` }}
            />
          </div>

          <ol className="grid gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {STEPS.map((s, i) => {
              const reached = progress >= i / (STEPS.length - 1) - 0.04;
              return (
                <li key={s.title} className="flex flex-col items-center text-center">
                  <img
                    src={s.img}
                    alt=""
                    width={720}
                    height={720}
                    loading="lazy"
                    className={`h-60 w-60 transition duration-500 ease-out ${
                      reached ? 'lg:scale-110' : 'lg:scale-90 lg:opacity-60'
                    }`}
                  />
                  <h3 className="mt-3 text-2xl font-extrabold lg:mt-20">
                    {i + 1}. {s.title}
                  </h3>
                  <p className="mt-2 max-w-[17rem] text-base leading-relaxed text-slate-600">{s.text}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
};
