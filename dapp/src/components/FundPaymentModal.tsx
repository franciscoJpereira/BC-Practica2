import React, { useState } from 'react';
import { Wallet, Coins } from 'lucide-react';
import { ethers } from 'ethers';
import { PaymentRecord } from '../types/payment';
import { designationPending, remainingWei, shortAddress } from '../utils/paymentRules';
import { ModalShell, ModalActions } from './ModalShell';
import headerImg from '../assets/img/monedas.webp';

interface FundPaymentModalProps {
  payment: PaymentRecord;
  onClose: () => void;
  onConfirmFund: (paymentId: string, amountEth: string) => Promise<unknown>;
}

/** pay(_paymentId): deposita ETH en el escrow, sin superar lo adeudado. */
export const FundPaymentModal: React.FC<FundPaymentModalProps> = ({ payment, onClose, onConfirmFund }) => {
  const remaining = remainingWei(payment);
  const remainingEth = ethers.utils.formatEther(remaining);
  const [fundEth, setFundEth] = useState<string>(remainingEth);
  const [submitting, setSubmitting] = useState<boolean>(false);

  let fundWei = ethers.BigNumber.from(0);
  try {
    fundWei = ethers.utils.parseEther(fundEth || '0');
  } catch {
    // entrada inválida
  }
  const valid = fundWei.gt(0) && fundWei.lte(remaining);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSubmitting(true);
    try {
      await onConfirmFund(payment.id, fundEth);
      onClose();
    } catch {
      // el error ya se muestra en el banner global
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Depositar fondos"
      subtitle={`Pago ${payment.shortId} con ${remainingEth} ETH pendientes`}
      icon={<Coins className="h-4 w-4" />}
      onClose={onClose}
      image={headerImg}
      tone="indigo"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-100 p-3 text-xs">
          <div>
            <span className="text-slate-600">Total acordado</span>
            <div className="font-display text-xl font-extrabold text-slate-900">{payment.amountEth} ETH</div>
          </div>
          <div>
            <span className="text-slate-600">Ya depositado</span>
            <div className="font-display text-xl font-extrabold text-emerald-700">{payment.payedEth} ETH</div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="fund-amount" className="text-sm font-bold">
              Importe en ETH
            </label>
            <button
              type="button"
              onClick={() => setFundEth(remainingEth)}
              className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-200"
            >
              Todo lo pendiente
            </button>
          </div>
          <input
            id="fund-amount"
            type="number"
            step="any"
            min="0"
            required
            value={fundEth}
            onChange={(e) => setFundEth(e.target.value)}
            className="field mt-2 !text-xl font-bold"
          />
          {!valid && fundEth && (
            <p className="mt-1.5 text-sm text-coral-600">
              El importe debe ser mayor que 0 y no superar {remainingEth} ETH.
            </p>
          )}
          {valid && fundWei.eq(remaining) && designationPending(payment) && (
            <p className="mt-1.5 rounded-xl bg-mango-100 px-3 py-2 text-sm text-mango-900">
              Con este depósito el pago queda completo y el garante designado (
              {shortAddress(payment.designatedGuarantor!)}) ya no podrá depositar su garantía: el contrato solo acepta
              garantías en pagos sin saldar.
            </p>
          )}
        </div>

        <ModalActions
          onCancel={onClose}
          submitting={submitting}
          disabled={!valid}
          submitLabel={`Depositar ${fundEth || '0'} ETH`}
          icon={<Wallet className="h-4 w-4" />}
        />
      </form>
    </ModalShell>
  );
};
