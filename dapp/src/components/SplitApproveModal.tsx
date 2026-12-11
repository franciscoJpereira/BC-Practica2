import React, { useState } from 'react';
import { Scissors, ExternalLink, FileCode2, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ethers } from 'ethers';
import { PaymentRecord } from '../types/payment';
import { getIpfsGatewayUrl } from '../services/ipfsService';
import { splitValueNeeded } from '../utils/paymentRules';
import { ModalShell, ModalActions } from './ModalShell';
import headerImg from '../assets/img/entrega.webp';

interface SplitApproveModalProps {
  payment: PaymentRecord;
  onClose: () => void;
  onConfirmSplit: (paymentId: string, amountEth: string) => Promise<unknown>;
}

const trimEth = (wei: ethers.BigNumber) =>
  ethers.utils.formatEther(wei).replace(/\.0$/, '');

/**
 * splitAndApproveMilestone(_paymentId, _amount): aprueba `_amount` del pago.
 * El contrato usa primero lo ya depositado y solo pide como msg.value lo que falte.
 * Si se aprueba el 100%, el pago se aprueba en el sitio; si no, se divide en un sub-pago aprobado.
 */
export const SplitApproveModal: React.FC<SplitApproveModalProps> = ({
  payment,
  onClose,
  onConfirmSplit,
}) => {
  const totalWei = ethers.BigNumber.from(payment.amountWei);
  const [amountEth, setAmountEth] = useState<string>(payment.amountEth);
  const [submitting, setSubmitting] = useState<boolean>(false);

  let amountWei = ethers.BigNumber.from(0);
  try {
    amountWei = ethers.utils.parseEther(amountEth || '0');
  } catch {
    // entrada inválida: se trata como 0
  }
  const isFull = amountWei.eq(totalWei);
  const valid = amountWei.gt(0) && amountWei.lte(totalWei) && (!payment.wasSlashed || isFull);
  const valueToSend = valid ? splitValueNeeded(payment, amountWei) : ethers.BigNumber.from(0);
  const remaining = valid ? totalWei.sub(amountWei) : totalWei;

  const applyPreset = (ratio: number) => {
    const wei = totalWei.mul(Math.round(ratio * 10000)).div(10000);
    setAmountEth(ethers.utils.formatEther(wei));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSubmitting(true);
    try {
      await onConfirmSplit(payment.id, amountEth);
      onClose();
    } catch {
      // el error ya se muestra en el banner global
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Aprobar la entrega"
      subtitle={`Pago ${payment.shortId} con ${payment.payedEth} de ${payment.amountEth} ETH depositados`}
      icon={<Scissors className="h-4 w-4" />}
      onClose={onClose}
      image={headerImg}
      tone="emerald"
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-2xl bg-slate-100 p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <FileCode2 className="h-3.5 w-3.5 text-emerald-700" />
              Entrega del proveedor
            </span>
            <a
              href={getIpfsGatewayUrl(payment.deliverableCID)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
            >
              <span>Revisar</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <p className="mt-1.5 truncate font-mono text-xs text-slate-800">{payment.deliverableCID}</p>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="split-amount" className="text-sm font-bold">
              Importe que apruebas, en ETH
            </label>
            {!payment.wasSlashed && (
              <div className="flex items-center gap-1">
                {[0.25, 0.5, 0.75, 1].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => applyPreset(r)}
                    className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-200"
                  >
                    {r * 100}%
                  </button>
                ))}
              </div>
            )}
          </div>
          <input
            id="split-amount"
            type="number"
            step="any"
            min="0"
            required
            readOnly={payment.wasSlashed}
            value={amountEth}
            onChange={(e) => setAmountEth(e.target.value)}
            className="field mt-2 !text-xl font-bold"
          />
          {payment.wasSlashed && (
            <p className="mt-1.5 text-sm text-mango-800">
              Este pago fue penalizado: el contrato solo permite aprobar el 100%.
            </p>
          )}
          {!valid && amountEth && !payment.wasSlashed && (
            <p className="mt-1.5 text-sm text-coral-600">
              El monto debe ser mayor que 0 y no superar {payment.amountEth} ETH.
            </p>
          )}
        </div>

        {/* Reparto visual entre lo aprobado y lo pendiente */}
        <div className="h-4 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
          <div
            className="h-full rounded-full bg-emerald-500 transition-[width] duration-500"
            style={{ width: `${valid && !totalWei.isZero() ? amountWei.mul(10000).div(totalWei).toNumber() / 100 : 0}%` }}
          />
        </div>

        <div className="grid grid-cols-3 items-center gap-2 rounded-2xl bg-slate-100 p-3 text-center">
          <div>
            <div className="text-xs text-slate-600">{isFull ? 'Se aprueba el pago' : 'Parte aprobada'}</div>
            <div className="font-display text-xl font-extrabold text-emerald-600">{trimEth(valid ? amountWei : ethers.BigNumber.from(0))} ETH</div>
            <div className="text-xs text-emerald-600">Cobrable de inmediato</div>
          </div>
          <div className="flex justify-center text-slate-400">
            <ArrowRight className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs text-slate-600">Queda pendiente</div>
            <div className="font-display text-xl font-extrabold text-slate-800">{trimEth(remaining)} ETH</div>
            <div className="text-xs text-slate-600">{isFull ? 'Nada' : 'En el pago original'}</div>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-100 px-3 py-2 text-xs text-slate-700">
          Envías ahora:{' '}
          <span className="font-mono font-bold text-slate-900">{trimEth(valueToSend)} ETH</span>
          <span className="text-slate-600"> (se usa primero lo ya depositado: {payment.payedEth} ETH)</span>
        </div>

        <ModalActions
          onCancel={onClose}
          submitting={submitting}
          disabled={!valid}
          submitLabel={isFull ? 'Aprobar el 100%' : 'Dividir y aprobar'}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </form>
    </ModalShell>
  );
};
