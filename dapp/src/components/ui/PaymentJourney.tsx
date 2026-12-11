import React from 'react';
import { Check } from 'lucide-react';
import { ethers } from 'ethers';
import { PaymentRecord } from '../../types/payment';
import { PaymentIndex, effectivePayedWei, hasDeliverable, nowSec } from '../../utils/paymentRules';

/**
 * Recorrido visual de un pago: acuerdo, fondos, entrega, aprobación y cobro.
 * Solo lee el estado ya calculado; no decide qué acciones están disponibles.
 */
export const PaymentJourney: React.FC<{ payment: PaymentRecord; index: PaymentIndex }> = ({ payment, index }) => {
  const total = ethers.BigNumber.from(payment.amountWei);
  const funded = payment.claimed ? total : effectivePayedWei(payment, index);
  const pct = total.isZero() ? 0 : Math.min(100, funded.mul(10000).div(total).toNumber() / 100);
  const delivered = hasDeliverable(payment);
  const maturedWithDelivery = !payment.approved && delivered && !payment.disputed && payment.dueTime <= nowSec();

  const steps = [
    { label: 'Acuerdo', done: true },
    { label: pct > 0 && pct < 100 ? `Fondos al ${Math.floor(pct)} %` : 'Fondos', done: pct >= 100, partial: pct },
    { label: 'Entrega', done: delivered || payment.claimed },
    {
      label: payment.disputed ? 'En disputa' : maturedWithDelivery ? 'Plazo cumplido' : payment.approved ? 'Aprobado' : 'Revisión',
      done: payment.approved || payment.claimed || maturedWithDelivery,
      alert: payment.disputed,
    },
    { label: 'Cobro', done: payment.claimed },
  ];

  return (
    <ol className="mt-5 grid grid-cols-5 gap-1.5" aria-label="Estado del pago">
      {steps.map((s, i) => (
        <li key={i} className="min-w-0">
          <div className="h-2 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full origin-left animate-grow-x rounded-full transition-[width] duration-700 ${
                s.alert ? 'bg-coral-500' : 'bg-emerald-500'
              }`}
              style={{ width: s.alert || s.done ? '100%' : `${s.partial ?? 0}%`, animationDelay: `${i * 110}ms` }}
            />
          </div>
          <div
            className={`mt-1.5 flex items-start gap-1 text-xs leading-tight ${
              s.alert ? 'font-semibold text-coral-600' : s.done ? 'font-semibold text-emerald-700' : 'text-slate-500'
            }`}
          >
            {s.done && !s.alert && <Check className="mt-px hidden h-3.5 w-3.5 shrink-0 sm:block" strokeWidth={3} />}
            <span>{s.label}</span>
            <span className="sr-only">{s.done ? ' (completado)' : ' (pendiente)'}</span>
          </div>
        </li>
      ))}
    </ol>
  );
};
