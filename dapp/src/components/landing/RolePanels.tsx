import React, { useState } from 'react';
import { UserRole } from '../../types/payment';
import safeImg from '../../assets/img/caja-fuerte.webp';
import deliveryImg from '../../assets/img/entrega.webp';
import shieldImg from '../../assets/img/escudo.webp';

const ROLES: {
  role: UserRole;
  name: string;
  promise: string;
  points: string[];
  cta: string;
  img: string;
  bg: string;
  btn: string;
}[] = [
  {
    role: 'client',
    name: 'Cliente',
    promise: 'Paga por trabajo entregado, no por promesas',
    points: ['Deposita todo al crear el pago o más adelante', 'Aprueba la entrega completa o solo un hito', 'Abre una disputa si algo no cumple el acuerdo'],
    cta: 'Entrar como cliente',
    img: safeImg,
    bg: 'bg-indigo-200',
    btn: 'bg-indigo-600 text-white hover:bg-indigo-500',
  },
  {
    role: 'provider',
    name: 'Proveedor',
    promise: 'Trabaja viendo el dinero ya depositado',
    points: ['Comprueba los fondos antes de terminar', 'Cobra tú mismo, sin perseguir facturas', 'Si el cliente no paga a tiempo, ejecuta la garantía'],
    cta: 'Entrar como proveedor',
    img: deliveryImg,
    bg: 'bg-emerald-200',
    btn: 'bg-emerald-700 text-white hover:bg-emerald-600',
  },
  {
    role: 'guarantor',
    name: 'Garante',
    promise: 'Respalda un pago y haz posible el trato',
    points: ['Elige qué pago respaldas y con cuánto', 'Recupera tu depósito cuando el cliente paga', 'Si el cliente incumple, tu garantía cubre al proveedor'],
    cta: 'Entrar como garante',
    img: shieldImg,
    bg: 'bg-mango-200',
    btn: 'bg-indigo-950 text-white hover:bg-indigo-900',
  },
];

/** Tres paneles: el activo se abre y los otros dos se pliegan. */
export const RolePanels: React.FC<{ onEnterAs: (role: UserRole) => void }> = ({ onEnterAs }) => {
  const [active, setActive] = useState<UserRole>('client');
  return (
    <section id="roles" className="bg-white pb-20 sm:pb-28">
      <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
        <h2 className="max-w-3xl text-4xl font-extrabold leading-[1.02] sm:text-6xl">Cada parte sabe a qué atenerse</h2>
        <div className="mt-10 flex flex-col gap-3 lg:h-[30rem] lg:flex-row">
          {ROLES.map((r) => {
            const open = active === r.role;
            return (
              <article
                key={r.role}
                onMouseEnter={() => setActive(r.role)}
                className={`relative overflow-hidden rounded-[2rem] ${r.bg} transition-[flex-grow] duration-500 ease-[cubic-bezier(.3,.9,.3,1)] lg:min-w-0 lg:basis-0 ${
                  open ? 'lg:grow-[3.4]' : 'lg:grow'
                }`}
              >
                <h3 className="relative z-10">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setActive(r.role)}
                    onFocus={() => setActive(r.role)}
                    className="w-full rounded-[2rem] px-7 pb-2 pt-7 text-left font-display text-2xl font-extrabold"
                  >
                    {r.name}
                  </button>
                </h3>
                <div
                  className={`relative z-10 px-7 pb-7 transition-opacity lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-[27rem] lg:flex-col lg:pt-20 ${
                    open ? 'duration-300 lg:delay-200' : 'hidden duration-100 lg:invisible lg:flex lg:opacity-0'
                  }`}
                >
                  <p className="max-w-[18ch] font-display text-3xl font-extrabold leading-[1.05] sm:text-4xl">{r.promise}</p>
                  <ul className="mt-5 max-w-[19rem] space-y-2 text-base leading-snug text-slate-800">
                    {r.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => onEnterAs(r.role)} className={`btn mt-6 self-start px-5 py-3 text-base shadow-key lg:mt-auto ${r.btn}`}>
                    {r.cta}
                  </button>
                </div>
                <img
                  src={r.img}
                  alt=""
                  width={720}
                  height={720}
                  loading="lazy"
                  className={`pointer-events-none absolute transition-all duration-500 ease-[cubic-bezier(.3,.9,.3,1)] lg:block ${
                    open
                      ? '-right-8 -top-6 hidden w-40 sm:block sm:w-64 lg:bottom-0 lg:right-0 lg:top-auto lg:w-[23rem]'
                      : '-right-2 -top-5 w-28 lg:bottom-6 lg:right-1/2 lg:top-auto lg:w-56 lg:translate-x-1/2'
                  }`}
                />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
