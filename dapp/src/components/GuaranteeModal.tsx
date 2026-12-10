import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { ethers } from 'ethers';
import { PaymentRecord } from '../types/payment';
import { remainingWei, shortAddress } from '../utils/paymentRules';
import { ModalShell, ModalActions } from './ModalShell';
import headerImg from '../assets/img/escudo.webp';

interface GuaranteeModalProps {
  payment: PaymentRecord;
  onClose: () => void;
  onConfirm: (paymentId: string, amountEth: string) => Promise<unknown>;
}

/** addGuarantor(_paymentId): deposita ETH como respaldo del pago. */
export const GuaranteeModal: React.FC<GuaranteeModalProps> = ({ payment, onClose, onConfirm }) => {
  const suggested = ethers.utils.formatEther(remainingWei(payment));
  const [amountEth, setAmountEth] = useState<string>(suggested);
  const [submitting, setSubmitting] = useState<boolean>(false);

  let amountWei = ethers.BigNumber.from(0);
  try {
    amountWei = ethers.utils.parseEther(amountEth || '0');
  } catch {
    // entrada inválida
  }
  const valid = amountWei.gt(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSubmitting(true);
    try {
      await onConfirm(payment.id, amountEth);
      onClose();
    } catch {
      // el error ya se muestra en el banner global
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Respaldar este pago"
      subtitle={`Pago ${payment.shortId} de ${payment.amountEth} ETH`}
      icon={<ShieldCheck className="h-4 w-4" />}
      onClose={onClose}
      image={headerImg}
      tone="mango"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-sm">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-slate-100 px-4 py-3">
            <div className="text-xs text-slate-600">Cliente</div>
            <div className="mt-1 font-mono text-slate-800">{shortAddress(payment.debtor)}</div>
          </div>
          <div className="rounded-2xl bg-slate-100 px-4 py-3">
            <div className="text-xs text-slate-600">Proveedor</div>
            <div className="mt-1 font-mono text-slate-800">{shortAddress(payment.beneficiary)}</div>
          </div>
        </div>

        <ul className="list-disc space-y-1 pl-4 text-slate-700">
          <li>
            Si el cliente no paga a tiempo y hay una entrega, el proveedor puede quedarse con tu depósito.
          </li>
          <li>
            Si el cliente paga por completo o cubre la deuda con otro cobro, recuperas tu depósito desde «Mis garantías».
          </li>
        </ul>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="guarantee-amount" className="text-sm font-bold">
              Tu garantía en ETH
            </label>
            <button
              type="button"
              onClick={() => setAmountEth(suggested)}
              className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-200"
            >
              Cubrir todo lo pendiente
            </button>
          </div>
          <input
            id="guarantee-amount"
            type="number"
            step="any"
            min="0"
            required
            value={amountEth}
            onChange={(e) => setAmountEth(e.target.value)}
            className="field mt-2 !text-xl font-bold"
          />
        </div>

        <ModalActions
          onCancel={onClose}
          submitting={submitting}
          disabled={!valid}
          submitLabel={`Depositar ${amountEth || '0'} ETH`}
          tone="amber"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
      </form>
    </ModalShell>
  );
};
