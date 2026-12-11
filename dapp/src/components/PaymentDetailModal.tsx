import React from 'react';
import { FileText, ExternalLink, Receipt } from 'lucide-react';
import { PaymentRecord } from '../types/payment';
import { getIpfsGatewayUrl } from '../services/ipfsService';
import { PaymentIndex, ZERO_ADDRESS, formatShortId } from '../utils/paymentRules';
import { ModalShell } from './ModalShell';
import headerImg from '../assets/img/contrato.webp';
import { StatusBadge, PaymentRelations } from './PaymentBadges';

interface PaymentDetailModalProps {
  payment: PaymentRecord;
  index: PaymentIndex;
  contractAddress: string;
  onClose: () => void;
}

const Field: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono = true }) => (
  <div className="rounded-2xl bg-slate-100 px-4 py-3">
    <div className="text-xs text-slate-600">{label}</div>
    <div className={`truncate font-semibold ${mono ? 'font-mono' : ''}`} title={value}>
      {value}
    </div>
  </div>
);

/** Vista completa del struct Payment tal como lo devuelve payments(id). */
export const PaymentDetailModal: React.FC<PaymentDetailModalProps> = ({
  payment,
  index,
  contractAddress,
  onClose,
}) => (
  <ModalShell
    title={`Pago ${payment.shortId}`}
    subtitle={`${payment.payedEth} de ${payment.amountEth} ETH depositados`}
    icon={<Receipt className="h-4 w-4" />}
    onClose={onClose}
    image={headerImg}
    width="lg"
  >
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge payment={payment} />
        {payment.approved && !payment.claimed && <span className="text-emerald-600">Aprobado por el cliente</span>}
        {payment.wasSlashed && <span className="text-rose-700">Cliente penalizado</span>}
      </div>

      <Field label="Identificador" value={payment.id} />
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Cliente" value={payment.debtor} />
        <Field label="Proveedor" value={payment.beneficiary} />
        <Field
          label="Garante"
          value={
            payment.guarantor !== ZERO_ADDRESS
              ? payment.guarantor
              : payment.designatedGuarantor
              ? `Designado (sin depositar): ${payment.designatedGuarantor}`
              : 'Sin garante'
          }
        />
        <Field label="Garantía depositada" value={`${payment.guarantorAmountEth} ETH`} />
        <Field label="Vencimiento" value={new Date(payment.dueTime * 1000).toLocaleString('es-ES')} mono={false} />
        <Field label="Contrato" value={contractAddress} />
        <Field label="Cubierto con el cobro" value={formatShortId(payment.paidWithPaymentId)} />
        <Field label="Respalda la deuda" value={formatShortId(payment.paysPaymentId)} />
      </div>

      <PaymentRelations payment={payment} index={index} />

      <div className="space-y-1.5 rounded-2xl bg-slate-100 p-3">
        <div className="flex items-center justify-between">
          <span className="text-slate-600">Acuerdo</span>
          <a
            href={getIpfsGatewayUrl(payment.agreementCID)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-emerald-600 hover:underline"
          >
            <span>{payment.agreementCID.slice(0, 14)}…</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-600">Entrega</span>
          {payment.deliverableCID ? (
            <a
              href={getIpfsGatewayUrl(payment.deliverableCID)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-emerald-700 hover:underline"
            >
              <span>{payment.deliverableCID.slice(0, 14)}…</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <span className="font-mono text-slate-600">Pendiente</span>
          )}
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <a
          href={getIpfsGatewayUrl(payment.agreementCID)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Abrir el acuerdo</span>
        </a>
      </div>
    </div>
  </ModalShell>
);
