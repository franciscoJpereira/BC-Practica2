import React, { useMemo, useState } from 'react';
import { Link2 } from 'lucide-react';
import { ethers } from 'ethers';
import { PaymentRecord } from '../types/payment';
import { crossPayProblem, isBeneficiary, remainingWei, shortAddress } from '../utils/paymentRules';
import { ModalShell, ModalActions } from './ModalShell';
import headerImg from '../assets/img/monedas.webp';

interface CrossPayModalProps {
  debt: PaymentRecord;
  account: string;
  payments: PaymentRecord[];
  onClose: () => void;
  onConfirm: (receivableId: string, debtId: string) => Promise<unknown>;
}

/**
 * payWithPayment(_withId, _paymentId): salda una deuda propia con un pago que te deben.
 * Lista los cobros de la cuenta y marca cuáles acepta el contrato y por qué no los demás.
 */
export const CrossPayModal: React.FC<CrossPayModalProps> = ({ debt, account, payments, onClose, onConfirm }) => {
  const candidates = useMemo(
    () =>
      payments
        .filter((p) => p.id !== debt.id && isBeneficiary(p, account) && !p.claimed)
        .map((p) => ({ p, problem: crossPayProblem(p, debt, account) })),
    [payments, debt, account]
  );
  const firstValid = candidates.find((c) => !c.problem)?.p.id ?? '';
  const [selected, setSelected] = useState<string>(firstValid);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const owedEth = ethers.utils.formatEther(remainingWei(debt));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    try {
      await onConfirm(selected, debt.id);
      onClose();
    } catch {
      // el error ya se muestra en el banner global
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Saldar con un cobro"
      subtitle={`Pago ${debt.shortId} con ${owedEth} ETH pendientes`}
      icon={<Link2 className="h-4 w-4" />}
      onClose={onClose}
      image={headerImg}
      tone="indigo"
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-sm">
        <p className="text-slate-700">
          Elige un pago del que seas beneficiario. Cubre los {owedEth} ETH pendientes y, si es mayor, se divide.
          Tu acreedor cobrará cuando ese pago esté depositado y aprobado (o vencido con entrega).
        </p>

        {candidates.length === 0 ? (
          <div className="rounded-2xl bg-slate-100 p-4 text-center text-slate-600">
            No tienes cobros pendientes con los que saldar esta deuda.
          </div>
        ) : (
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {candidates.map(({ p, problem }) => (
              <label
                key={p.id}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 px-4 py-3 transition-colors ${
                  problem
                    ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                    : selected === p.id
                    ? 'border-indigo-500 bg-indigo-100'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="receivable"
                  value={p.id}
                  disabled={!!problem}
                  checked={selected === p.id}
                  onChange={() => setSelected(p.id)}
                  className="mt-0.5"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Pago {p.shortId}</span>
                    <span className="font-mono text-indigo-700">
                      {p.payedEth} / {p.amountEth} ETH
                    </span>
                  </div>
                  <div className="mt-0.5 text-slate-600">
                    Te lo debe {shortAddress(p.debtor)} y vence el {new Date(p.dueTime * 1000).toLocaleDateString('es-ES')}
                  </div>
                  {problem && <div className="mt-1 text-mango-800">{problem}</div>}
                </div>
              </label>
            ))}
          </div>
        )}

        <ModalActions
          onCancel={onClose}
          submitting={submitting}
          disabled={!selected}
          tone="sky"
          submitLabel="Vincular y saldar"
          icon={<Link2 className="h-4 w-4" />}
        />
      </form>
    </ModalShell>
  );
};
