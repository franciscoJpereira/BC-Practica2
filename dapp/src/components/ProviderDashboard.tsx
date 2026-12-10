import React, { useState } from 'react';
import {
  Upload,
  Coins,
  ExternalLink,
  CheckCircle2,
  Filter,
  Send,
  Flame,
  ShieldCheck,
  Info,
  Link2,
} from 'lucide-react';
import { PaymentRecord } from '../types/payment';
import { IPFSManager } from './IPFSManager';
import { getIpfsGatewayUrl } from '../services/ipfsService';
import {
  PaymentIndex,
  canExecuteGuarantee,
  canSlash,
  claimProblem,
  isBeneficiary,
  isLinkedCreditor,
  shortAddress,
} from '../utils/paymentRules';
import { ActionButton, PaymentRelations, StatusBadge } from './PaymentBadges';
import { RoleHeader, EmptyState } from './ui/RoleHeader';
import { PaymentJourney } from './ui/PaymentJourney';
import emptyImg from '../assets/img/caja-vacia.webp';

interface ProviderDashboardProps {
  account: string;
  payments: PaymentRecord[];
  index: PaymentIndex;
  onSubmitDeliverable: (paymentId: string, deliverableCID: string) => Promise<unknown>;
  onClaimPayment: (paymentId: string) => Promise<unknown>;
  onSlashPayer: (paymentId: string) => Promise<unknown>;
  onExecuteGuarantee: (paymentId: string) => Promise<unknown>;
  onOpenDetail: (payment: PaymentRecord) => void;
  onSelectPaymentForLog: (paymentId: string) => void;
}

export const ProviderDashboard: React.FC<ProviderDashboardProps> = ({
  account,
  payments,
  index,
  onSubmitDeliverable,
  onClaimPayment,
  onSlashPayer,
  onExecuteGuarantee,
  onOpenDetail,
  onSelectPaymentForLog,
}) => {
  const [onlyMine, setOnlyMine] = useState<boolean>(true);
  const [draftCids, setDraftCids] = useState<Record<string, string>>({});
  const [openPortalId, setOpenPortalId] = useState<string | null>(null);

  // Mis cobros, y también los cobros de terceros que respaldan una deuda a mi favor (puedo penalizarlos)
  const relevant = (p: PaymentRecord) => isBeneficiary(p, account) || isLinkedCreditor(p, index, account);
  const visiblePayments = payments.filter((p) => !onlyMine || !account || relevant(p));
  const mineOpen = payments.filter((p) => account && isBeneficiary(p, account) && !p.claimed);

  const claimableEth = mineOpen
    .filter((p) => !claimProblem(p, index, account))
    .reduce((acc, p) => acc + (parseFloat(p.amountEth) || 0), 0);

  const handleSendDeliverable = async (paymentId: string) => {
    const cid = draftCids[paymentId]?.trim();
    if (!cid) return;
    try {
      await onSubmitDeliverable(paymentId, cid);
      setOpenPortalId(null);
    } catch {
      // el error ya se muestra en el banner global
    }
  };

  return (
    <div className="space-y-6">
      <RoleHeader
        role="provider"
        title="Entrega y cobra"
        text="Comprueba que el dinero está depositado, sube tu trabajo y cobra tú mismo."
        stats={[
          { label: 'Listo para cobrar', value: claimableEth, decimals: 4, unit: 'ETH' },
          { label: 'Cobros abiertos', value: mineOpen.length },
          { label: 'Entregas registradas', value: mineOpen.filter((p) => Boolean(p.deliverableCID)).length },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold">Mis cobros</h2>
          <p className="text-sm text-slate-600">
            Si el cliente no paga a tiempo, puedes penalizarlo o quedarte con la garantía.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOnlyMine(!onlyMine)}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition ${
            onlyMine ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700 hover:text-slate-900'
          }`}
        >
          <Filter className="h-3.5 w-3.5" />
          <span>{onlyMine ? 'Solo los míos' : 'Todos los pagos'}</span>
        </button>
      </div>

      <div className="space-y-4">
        {visiblePayments.map((payment) => {
          const mine = isBeneficiary(payment, account);
          const asLinkedCreditor = !mine && isLinkedCreditor(payment, index, account);
          const claimBlock = mine ? claimProblem(payment, index, account) : 'No eres el beneficiario.';
          const slashable = canSlash(payment, index, account);
          const guaranteeExecutable = canExecuteGuarantee(payment, account);
          const canDeliver = mine && !payment.claimed && !payment.approved;
          const isPortalOpen = openPortalId === payment.id;
          const draftCid = draftCids[payment.id] ?? '';

          return (
            <div
              key={payment.id}
              className="panel p-5 transition hover:border-emerald-300 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(payment)}
                      className="font-display text-xl font-extrabold hover:text-emerald-700"
                      title="Ver todos los datos del pago"
                    >
                      Pago {payment.shortId}
                    </button>
                    <StatusBadge payment={payment} />
                    {asLinkedCreditor && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700">
                        <Link2 className="h-3 w-3" /> Respalda una deuda a tu favor
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    Cliente <span className="font-mono text-slate-900">{shortAddress(payment.debtor)}</span>
                    {!mine && (
                      <>
                        {' '}para <span className="font-mono text-slate-900">{shortAddress(payment.beneficiary)}</span>
                      </>
                    )}
                  </p>
                </div>
                <div className="w-full sm:w-auto sm:text-right">
                  <div className="font-display text-2xl font-extrabold leading-tight">{payment.amountEth} ETH</div>
                  <div className="text-sm text-slate-600">{payment.payedEth} ETH depositados</div>
                  <div className="text-sm text-slate-600">
                    Vence el {new Date(payment.dueTime * 1000).toLocaleString('es-ES')}
                  </div>
                </div>
              </div>

              <PaymentJourney payment={payment} index={index} />

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-100 px-4 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Acuerdo</span>
                    <a
                      href={getIpfsGatewayUrl(payment.agreementCID)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline"
                    >
                      <span>Abrir</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-600">{payment.agreementCID}</p>
                </div>
                <div className="rounded-2xl bg-slate-100 px-4 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Tu entrega</span>
                    {payment.deliverableCID && (
                      <a
                        href={getIpfsGatewayUrl(payment.deliverableCID)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline"
                      >
                        <span>Abrir</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <p className={`mt-0.5 truncate text-xs text-slate-600 ${payment.deliverableCID ? 'font-mono' : ''}`}>
                    {payment.deliverableCID || 'Aún no la has subido'}
                  </p>
                </div>
              </div>

              <PaymentRelations payment={payment} index={index} />

              {canDeliver && isPortalOpen && (
                <div className="mt-4 animate-fade-in rounded-2xl bg-emerald-50 p-4">
                  <IPFSManager
                    label="Sube tu trabajo"
                    helperText="Queda guardado en IPFS. Puedes reemplazarlo mientras no esté aprobado."
                    currentCid={draftCid}
                    onCidGenerated={(cid) => setDraftCids((prev) => ({ ...prev, [payment.id]: cid }))}
                    accentColor="sky"
                  />
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      disabled={!draftCid.trim()}
                      onClick={() => handleSendDeliverable(payment.id)}
                      className="btn bg-emerald-700 text-white shadow-key hover:bg-emerald-600"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Registrar entrega</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  {canDeliver && (
                    <ActionButton
                      onClick={() => setOpenPortalId(isPortalOpen ? null : payment.id)}
                      icon={<Upload className="h-3.5 w-3.5 text-emerald-700" />}
                      label={isPortalOpen ? 'Ocultar entrega' : payment.deliverableCID ? 'Reemplazar entrega' : 'Entregar'}
                    />
                  )}
                  <ActionButton
                    onClick={() => onOpenDetail(payment)}
                    icon={<Info className="h-3.5 w-3.5 text-emerald-700" />}
                    label="Detalle"
                  />
                  <ActionButton
                    onClick={() => onSelectPaymentForLog(payment.id)}
                    icon={<Filter className="h-3.5 w-3.5" />}
                    label="Actividad"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {slashable && (
                    <ActionButton
                      tone="rose"
                      onClick={() => onSlashPayer(payment.id).catch(() => undefined)}
                      icon={<Flame className="h-3.5 w-3.5" />}
                      label="Penalizar al cliente"
                      title="slashPayer: penaliza al deudor y, si hay garantía, te la transfiere"
                    />
                  )}
                  {guaranteeExecutable && (
                    <ActionButton
                      tone="amber"
                      onClick={() => onExecuteGuarantee(payment.id).catch(() => undefined)}
                      icon={<ShieldCheck className="h-3.5 w-3.5" />}
                      label={`Cobrar garantía (${payment.guarantorAmountEth} ETH)`}
                      title="executeGuarantee: cobra el depósito del garante sin penalizar al deudor"
                    />
                  )}
                  {mine &&
                    (payment.claimed ? (
                      <span className="inline-flex items-center gap-1.5 text-base font-bold text-emerald-700">
                        <CheckCircle2 className="h-5 w-5" /> Cobrado
                      </span>
                    ) : (
                      <ActionButton
                        tone="primary"
                        disabled={!!claimBlock}
                        title={claimBlock ?? 'claim: transfiere los fondos a tu cuenta'}
                        onClick={() => onClaimPayment(payment.id).catch(() => undefined)}
                        icon={<Coins className="h-4 w-4" />}
                        label={`Cobrar ${payment.amountEth} ETH`}
                      />
                    ))}
                </div>
              </div>
              {mine && !payment.claimed && claimBlock && (
                <p className="mt-2 text-right text-sm text-slate-600">Para cobrar: {claimBlock}</p>
              )}
            </div>
          );
        })}

        {visiblePayments.length === 0 && (
          <EmptyState
            image={emptyImg}
            title={account ? 'Todavía no tienes cobros' : 'Conecta MetaMask para ver tus cobros'}
            text={account ? 'Cuando un cliente cree un pago a tu dirección, aparecerá aquí.' : undefined}
          />
        )}
      </div>
    </div>
  );
};
