import React, { useState } from 'react';
import { Gavel } from 'lucide-react';
import { ethers } from 'ethers';
import { PaymentRecord } from '../types/payment';
import { PaymentIndex, disputeBlockedByLink, disputeValueNeeded } from '../utils/paymentRules';
import { ModalShell, ModalActions } from './ModalShell';
import headerImg from '../assets/img/contrato.webp';

interface DisputeModalProps {
  payment: PaymentRecord;
  index: PaymentIndex;
  onClose: () => void;
  onConfirmDispute: (paymentId: string, valueWei: ethers.BigNumber, reason: string) => Promise<unknown>;
}

/**
 * disputePayment(_paymentId): congela el cobro del proveedor. El contrato exige que el pago
 * esté fondeado por completo, así que se envía como msg.value lo que falte.
 */
export const DisputeModal: React.FC<DisputeModalProps> = ({ payment, index, onClose, onConfirmDispute }) => {
  const [reason, setReason] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const value = disputeValueNeeded(payment, index);
  const blocked = disputeBlockedByLink(payment, index);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (blocked) return;
    setSubmitting(true);
    try {
      await onConfirmDispute(payment.id, value, reason.trim());
      onClose();
    } catch {
      // el error ya se muestra en el banner global
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Abrir una disputa"
      subtitle={`Pago ${payment.shortId} de ${payment.amountEth} ETH`}
      icon={<Gavel className="h-4 w-4" />}
      onClose={onClose}
      image={headerImg}
      tone="coral"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-sm">
        <p className="text-slate-700">
          Mientras dure la disputa, el proveedor no puede cobrar ni penalizarte. Solo tú puedes retirarla.
          Para abrirla, el importe completo tiene que estar depositado.
        </p>

        {blocked ? (
          <div className="rounded-2xl bg-mango-100 px-4 py-3 text-mango-900">
            Esta deuda está cubierta por un cruce y el cobro vinculado todavía no tiene fondos suficientes.
            Con un cruce no se puede enviar ETH adicional, así que aún no se puede disputar.
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-100 px-3 py-2 text-slate-700">
            Envías ahora:{' '}
            <span className="font-mono font-bold text-slate-900">{ethers.utils.formatEther(value)} ETH</span>
            {value.isZero() && <span className="text-slate-600"> (ya está todo depositado)</span>}
          </div>
        )}

        <div>
          <label htmlFor="dispute-reason" className="field-label">
            Motivo (se publica en la actividad)
          </label>
          <textarea
            id="dispute-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej.: el entregable no cumple los requisitos 2 y 4 del acuerdo"
            className="field"
          />
        </div>

        <ModalActions
          onCancel={onClose}
          submitting={submitting}
          disabled={blocked}
          tone="rose"
          submitLabel="Abrir disputa"
          icon={<Gavel className="h-4 w-4" />}
        />
      </form>
    </ModalShell>
  );
};
