import React from 'react';
import {
  CheckCircle2,
  Clock,
  FileCheck,
  Gavel,
  Link2,
  ShieldCheck,
  ShieldOff,
  ShieldQuestion,
  Flame,
  AlertTriangle,
  Archive,
} from 'lucide-react';
import { PaymentRecord } from '../types/payment';
import {
  PaymentIndex,
  PaymentStatus,
  designationPending,
  guarantorDiffersFromDesignated,
  STATUS_LABEL,
  formatShortId,
  guaranteeLocked,
  hasGuarantor,
  isLinkedDebt,
  isPledgedReceivable,
  paymentStatus,
  shortAddress,
} from '../utils/paymentRules';

const STATUS_STYLE: Record<PaymentStatus, { cls: string; icon: React.ReactNode }> = {
  claimed: { cls: 'bg-slate-100 text-slate-600', icon: <Archive className="h-3.5 w-3.5" /> },
  disputed: { cls: 'bg-coral-100 text-coral-600', icon: <Gavel className="h-3.5 w-3.5" /> },
  slashed: { cls: 'bg-coral-100 text-coral-600', icon: <Flame className="h-3.5 w-3.5" /> },
  linked: { cls: 'bg-indigo-100 text-indigo-700', icon: <Link2 className="h-3.5 w-3.5" /> },
  pledged: { cls: 'bg-indigo-100 text-indigo-700', icon: <Link2 className="h-3.5 w-3.5" /> },
  approved: { cls: 'bg-emerald-100 text-emerald-800', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  review: { cls: 'bg-mango-200 text-mango-900', icon: <FileCheck className="h-3.5 w-3.5" /> },
  overdue: { cls: 'bg-coral-100 text-coral-600', icon: <AlertTriangle className="h-3.5 w-3.5" /> },
  awaiting: { cls: 'bg-slate-100 text-slate-700', icon: <Clock className="h-3.5 w-3.5" /> },
};

export const StatusBadge: React.FC<{ payment: PaymentRecord }> = ({ payment }) => {
  const status = paymentStatus(payment);
  const { cls, icon } = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${cls}`}>
      {icon} {STATUS_LABEL[status]}
    </span>
  );
};

/** Información de garante y de cruce de deudas, si las hay. */
export const PaymentRelations: React.FC<{ payment: PaymentRecord; index: PaymentIndex }> = ({
  payment,
  index,
}) => {
  const items: React.ReactNode[] = [];

  if (hasGuarantor(payment)) {
    items.push(
      <div key="g" className="flex flex-wrap items-center gap-x-1.5">
        {guaranteeLocked(payment) ? (
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <ShieldOff className="h-3.5 w-3.5 text-slate-600" />
        )}
        <span className="text-slate-600">Garante</span>
        <span className="font-mono text-slate-800">{shortAddress(payment.guarantor)}</span>
        <span className="text-slate-600">·</span>
        <span className={guaranteeLocked(payment) ? 'font-mono text-emerald-600' : 'text-slate-600'}>
          {guaranteeLocked(payment) ? `${payment.guarantorAmountEth} ETH depositados` : 'garantía ya liberada o ejecutada'}
        </span>
      </div>
    );
  }

  if (designationPending(payment)) {
    items.push(
      <div key="d" className="flex flex-wrap items-center gap-x-1.5">
        <ShieldQuestion className="h-3.5 w-3.5 text-mango-600" />
        <span className="text-slate-600">Garante designado</span>
        <span className="font-mono text-slate-800">{shortAddress(payment.designatedGuarantor!)}</span>
        <span className="text-slate-600">·</span>
        <span className="text-mango-700">aún no ha depositado</span>
      </div>
    );
  } else if (guarantorDiffersFromDesignated(payment)) {
    items.push(
      <div key="d" className="flex flex-wrap items-center gap-x-1.5">
        <AlertTriangle className="h-3.5 w-3.5 text-coral-600" />
        <span className="text-coral-600">
          El garante no es el designado por el deudor ({shortAddress(payment.designatedGuarantor!)}).
        </span>
      </div>
    );
  }

  if (isLinkedDebt(payment)) {
    const linked = index.get(payment.paidWithPaymentId);
    items.push(
      <div key="l" className="flex flex-wrap items-center gap-x-1.5">
        <Link2 className="h-3.5 w-3.5 text-indigo-600" />
        <span className="text-slate-600">Cubierto con el cobro</span>
        <span className="font-mono text-indigo-700">{formatShortId(payment.paidWithPaymentId)}</span>
        {linked && (
          <span className="text-slate-600">
            ({linked.payedEth} / {linked.amountEth} ETH fondeados)
          </span>
        )}
      </div>
    );
  }

  if (isPledgedReceivable(payment)) {
    items.push(
      <div key="p" className="flex flex-wrap items-center gap-x-1.5">
        <Link2 className="h-3.5 w-3.5 text-indigo-600" />
        <span className="text-slate-600">Respalda la deuda</span>
        <span className="font-mono text-indigo-700">{formatShortId(payment.paysPaymentId)}</span>
      </div>
    );
  }

  if (payment.parentPaymentId) {
    items.push(
      <div key="s" className="flex flex-wrap items-center gap-x-1.5">
        <span className="text-slate-600">Dividido del pago</span>
        <span className="font-mono text-slate-700">{formatShortId(payment.parentPaymentId)}</span>
      </div>
    );
  }

  if (items.length === 0) return null;
  return (
    <div className="mt-4 space-y-1.5 rounded-2xl bg-slate-100 px-4 py-3 text-sm">
      {items}
    </div>
  );
};

/** Botón de acción con tono y motivo de deshabilitado como tooltip. */
export const ActionButton: React.FC<{
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  tone?: 'primary' | 'emerald' | 'sky' | 'rose' | 'amber' | 'violet' | 'neutral';
  disabled?: boolean;
  title?: string;
}> = ({ onClick, icon, label, tone = 'neutral', disabled, title }) => {
  const tones = {
    primary: 'bg-indigo-600 text-white shadow-key hover:bg-indigo-500',
    emerald: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200',
    sky: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200',
    rose: 'bg-coral-100 text-coral-600 hover:bg-coral-600 hover:text-white',
    amber: 'bg-mango-400 text-indigo-950 shadow-key hover:bg-mango-300',
    violet: 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200',
    neutral: 'bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-100',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`btn ${tones[tone]}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};
