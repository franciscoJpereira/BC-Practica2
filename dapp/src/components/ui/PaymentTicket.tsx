import React from 'react';
import { Check } from 'lucide-react';
import { shortAddress } from '../../utils/paymentRules';

interface PaymentTicketProps {
  amountEth: string;
  beneficiary: string;
  dueDate: Date;
  hasAgreement: boolean;
  guarantor: string;
  willFund: boolean;
}

const Row: React.FC<{ label: string; value: React.ReactNode; ready: boolean }> = ({ label, value, ready }) => (
  <div className="flex items-center justify-between gap-3 py-2.5">
    <dt className="text-sm text-indigo-900">{label}</dt>
    <dd className={`flex min-w-0 items-center gap-1.5 text-right text-sm font-bold ${ready ? '' : 'text-indigo-900/60'}`}>
      <span className="truncate">{value}</span>
      {ready && (
        <span className="flex h-5 w-5 shrink-0 animate-pop-in items-center justify-center rounded-full bg-emerald-600 text-white">
          <Check className="h-3 w-3" strokeWidth={4} />
        </span>
      )}
    </dd>
  </div>
);

/** Resguardo que se va rellenando mientras se escribe el formulario. Solo muestra lo escrito. */
export const PaymentTicket: React.FC<PaymentTicketProps> = ({
  amountEth,
  beneficiary,
  dueDate,
  hasAgreement,
  guarantor,
  willFund,
}) => {
  const validDate = !isNaN(dueDate.getTime());
  return (
    <aside
      aria-label="Resumen del pago"
      className="rounded-3xl bg-indigo-200 lg:sticky lg:top-24"
      style={{
        // Muescas laterales de un resguardo, a la altura de la línea de corte
        WebkitMaskImage:
          'radial-gradient(circle 11px at 0 8.6rem, transparent 98%, #000), radial-gradient(circle 11px at 100% 8.6rem, transparent 98%, #000)',
        WebkitMaskComposite: 'source-in',
        maskComposite: 'intersect',
      }}
    >
      <div className="h-[8.6rem] border-b-2 border-dashed border-indigo-950/25 px-6 pt-6">
        <p className="text-sm text-indigo-900">{willFund ? 'Depositas ahora' : 'Te comprometes a pagar'}</p>
        <p className="mt-1 truncate font-display text-5xl font-black leading-none tracking-tight" title={`${amountEth || '0'} ETH`}>
          {amountEth || '0'}
          <span className="ml-1.5 text-xl font-extrabold">ETH</span>
        </p>
      </div>
      <dl className="divide-y divide-indigo-950/10 px-6 py-3">
        <Row label="Para" value={beneficiary ? shortAddress(beneficiary) : 'Sin indicar'} ready={/^0x[0-9a-fA-F]{40}$/.test(beneficiary)} />
        <Row
          label="Vence"
          value={validDate ? dueDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin indicar'}
          ready={validDate}
        />
        <Row label="Acuerdo" value={hasAgreement ? 'Adjunto' : 'Falta subirlo'} ready={hasAgreement} />
        <Row label="Garante" value={guarantor ? shortAddress(guarantor) : 'Ninguno'} ready={/^0x[0-9a-fA-F]{40}$/.test(guarantor)} />
      </dl>
    </aside>
  );
};
