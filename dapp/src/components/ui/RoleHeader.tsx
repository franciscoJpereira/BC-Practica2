import React from 'react';
import { UserRole } from '../../types/payment';
import { CountUp } from './CountUp';
import safeImg from '../../assets/img/caja-fuerte.webp';
import deliveryImg from '../../assets/img/entrega.webp';
import shieldImg from '../../assets/img/escudo.webp';

export interface Stat {
  label: string;
  value: number;
  decimals?: number;
  unit?: string;
}

const LOOK: Record<UserRole, { bg: string; img: string; rule: string; muted: string }> = {
  client: { bg: 'bg-indigo-200', img: safeImg, rule: 'border-indigo-950/15', muted: 'text-indigo-900' },
  provider: { bg: 'bg-emerald-200', img: deliveryImg, rule: 'border-emerald-950/15', muted: 'text-emerald-900' },
  guarantor: { bg: 'bg-mango-200', img: shieldImg, rule: 'border-mango-900/20', muted: 'text-mango-900' },
};

/** Cabecera de cada panel: qué puedes hacer con este rol y tus cifras. */
export const RoleHeader: React.FC<{ role: UserRole; title: string; text: string; stats: Stat[] }> = ({
  role,
  title,
  text,
  stats,
}) => {
  const look = LOOK[role];
  return (
    <section className={`relative overflow-hidden rounded-[2rem] ${look.bg} p-6 sm:p-8`}>
      <div className="max-w-[34rem] pr-28 sm:pr-40">
        <h1 className="text-3xl font-extrabold leading-[1.05] sm:text-4xl">{title}</h1>
        <p className={`mt-2 text-base leading-snug ${look.muted}`}>{text}</p>
      </div>
      <img
        src={look.img}
        alt=""
        width={720}
        height={720}
        className="pointer-events-none absolute -right-5 top-0 w-40 animate-pop-in sm:right-3 sm:top-1/2 sm:-mt-32 sm:w-64"
      />
      <dl className={`relative mt-7 flex flex-wrap gap-x-10 gap-y-4 border-t pt-5 sm:mr-64 ${look.rule}`}>
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse">
            <dt className={`text-sm ${look.muted}`}>{s.label}</dt>
            <dd className="font-display text-3xl font-extrabold leading-tight">
              <CountUp value={s.value} decimals={s.decimals} />
              {s.unit && <span className="ml-1.5 text-lg font-bold">{s.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export const EmptyState: React.FC<{ image: string; title: string; text?: string }> = ({ image, title, text }) => (
  <div className="panel flex flex-col items-center px-6 pb-9 pt-4 text-center">
    <img src={image} alt="" width={720} height={720} className="w-44" />
    <p className="font-display text-xl font-bold">{title}</p>
    {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
  </div>
);
