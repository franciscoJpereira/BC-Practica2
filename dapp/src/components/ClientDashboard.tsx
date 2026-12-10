import React, { useState } from 'react';
import { ethers } from 'ethers';
import {
  PlusCircle,
  ExternalLink,
  Scissors,
  CheckCircle2,
  Filter,
  Wallet,
  Gavel,
  Undo2,
  Link2,
  Info,
  Flame,
  ShieldCheck,
} from 'lucide-react';
import { PaymentRecord } from '../types/payment';
import { IPFSManager } from './IPFSManager';
import { getIpfsGatewayUrl } from '../services/ipfsService';
import {
  PaymentIndex,
  canApprove,
  canDispute,
  canFund,
  canSplitApprove,
  canUndispute,
  crossPayProblem,
  isBeneficiary,
  isDebtor,
  isFullyPaid,
  isLinkedDebt,
  shortAddress,
} from '../utils/paymentRules';
import { ActionButton, PaymentRelations, StatusBadge } from './PaymentBadges';
import { RoleHeader, EmptyState } from './ui/RoleHeader';
import { PaymentJourney } from './ui/PaymentJourney';
import { PaymentTicket } from './ui/PaymentTicket';
import emptyImg from '../assets/img/caja-vacia.webp';

interface ClientDashboardProps {
  account: string;
  payments: PaymentRecord[];
  index: PaymentIndex;
  slashedCount: number;
  onCreatePayment: (params: {
    dueTime: number;
    amountEth: string;
    beneficiary: string;
    agreementCID: string;
    fundImmediately?: boolean;
    designatedGuarantor?: string;
  }) => Promise<unknown>;
  onApprove: (paymentId: string) => Promise<unknown>;
  onUndispute: (paymentId: string) => Promise<unknown>;
  onOpenFundModal: (payment: PaymentRecord) => void;
  onOpenSplitModal: (payment: PaymentRecord) => void;
  onOpenDisputeModal: (payment: PaymentRecord) => void;
  onOpenCrossPayModal: (payment: PaymentRecord) => void;
  onOpenDetail: (payment: PaymentRecord) => void;
  onSelectPaymentForLog: (paymentId: string) => void;
}

export const ClientDashboard: React.FC<ClientDashboardProps> = ({
  account,
  payments,
  index,
  slashedCount,
  onCreatePayment,
  onApprove,
  onUndispute,
  onOpenFundModal,
  onOpenSplitModal,
  onOpenDisputeModal,
  onOpenCrossPayModal,
  onOpenDetail,
  onSelectPaymentForLog,
}) => {
  const [beneficiary, setBeneficiary] = useState<string>('');
  const [amountEth, setAmountEth] = useState<string>('0.01');
  const [dueDays, setDueDays] = useState<string>('7');
  const [customDateTime, setCustomDateTime] = useState<string>('');
  const [agreementCID, setAgreementCID] = useState<string>('');
  const [fundImmediately, setFundImmediately] = useState<boolean>(true);
  const [withGuarantor, setWithGuarantor] = useState<boolean>(false);
  const [guarantorInput, setGuarantorInput] = useState<string>('');
  const [onlyMyDebts, setOnlyMyDebts] = useState<boolean>(true);
  const [creating, setCreating] = useState<boolean>(false);

  const visiblePayments = payments.filter((p) => !onlyMyDebts || !account || isDebtor(p, account));
  const myOpenDebts = payments.filter((p) => account && isDebtor(p, account) && !p.claimed);

  const escrowTotal = myOpenDebts.reduce((acc, p) => acc + (parseFloat(p.payedEth) || 0), 0);
  const pendingReviews = myOpenDebts.filter((p) => canApprove(p, account)).length;
  const hasReceivables = payments.some((p) => account && isBeneficiary(p, account) && !p.claimed);

  const same = (a: string, b: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
  const guarantorTrim = guarantorInput.trim();
  const guarantorError = !withGuarantor
    ? null
    : !guarantorTrim
    ? 'Indica la dirección del garante.'
    : !ethers.utils.isAddress(guarantorTrim)
    ? 'Dirección no válida.'
    : same(guarantorTrim, beneficiary)
    ? 'El beneficiario no puede ser garante (el contrato lo rechaza).'
    : null;
  const guarantorIsMe = withGuarantor && same(guarantorTrim, account);
  // Con el pago depositado completo, addGuarantor revierte (PaymentAlreadySettled).
  const effectiveFund = fundImmediately && !withGuarantor;

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!beneficiary.trim() || !amountEth || !agreementCID.trim() || guarantorError) return;

    const dueTimestamp = customDateTime
      ? Math.floor(new Date(customDateTime).getTime() / 1000)
      : Math.floor(Date.now() / 1000) + Math.max(1, parseInt(dueDays, 10) || 7) * 86400;

    setCreating(true);
    try {
      await onCreatePayment({
        dueTime: dueTimestamp,
        amountEth,
        beneficiary: beneficiary.trim(),
        agreementCID: agreementCID.trim(),
        fundImmediately: effectiveFund,
        designatedGuarantor: withGuarantor ? guarantorTrim : undefined,
      });
      setAgreementCID('');
      setGuarantorInput('');
      setWithGuarantor(false);
    } catch {
      // el error ya se muestra en el banner global
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {slashedCount > 0 && (
        <div className="flex items-start gap-3 rounded-2xl bg-coral-100 p-5 text-sm text-slate-900">
          <Flame className="mt-0.5 h-5 w-5 shrink-0 text-coral-600" />
          <div>
            <div className="font-bold">Tu cuenta tiene {slashedCount} pago(s) penalizado(s).</div>
            <div className="mt-0.5">
              No puedes crear pagos nuevos hasta depositar por completo las deudas penalizadas (pagando, aprobando o disputando). Si la cubres con un cruce, la penalización se levanta cuando se cobre.
            </div>
          </div>
        </div>
      )}

      <RoleHeader
        role="client"
        title="Encarga con tranquilidad"
        text="Deposita el pago, revisa la entrega y apruébala cuando esté como acordaron."
        stats={[
          { label: 'Depositado en el contrato', value: escrowTotal, decimals: 4, unit: 'ETH' },
          { label: 'Entregas por revisar', value: pendingReviews },
          { label: 'Pagos abiertos', value: myOpenDebts.length },
        ]}
      />

      {/* createPayment (+ pay opcional) */}
      <div className="panel p-5 sm:p-7">
        <div className="mb-6">
          <h2 className="text-2xl font-extrabold">Crear un pago</h2>
          <p className="text-sm text-slate-600">Indica a quién pagas, cuánto y hasta cuándo. Adjunta el acuerdo y listo.</p>
        </div>

        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <form onSubmit={handleSubmitCreate} className="min-w-0 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,.6fr)_minmax(0,1fr)]">
            <div className="sm:col-span-2">
              <label htmlFor="cp-beneficiary" className="field-label">
                Dirección del proveedor
              </label>
              <input
                id="cp-beneficiary"
                type="text"
                required
                value={beneficiary}
                onChange={(e) => setBeneficiary(e.target.value)}
                placeholder="0x..."
                className="field font-mono"
              />
            </div>

            <div>
              <label htmlFor="cp-amount" className="field-label">
                Importe en ETH
              </label>
              <input
                id="cp-amount"
                type="number"
                step="any"
                min="0"
                required
                value={amountEth}
                onChange={(e) => setAmountEth(e.target.value)}
                className="field font-bold"
              />
            </div>

            <div>
              <label htmlFor="cp-due" className="field-label">
                Vencimiento
              </label>
              <div className="flex gap-2">
                <select
                  id="cp-due"
                  value={dueDays}
                  onChange={(e) => {
                    setDueDays(e.target.value);
                    setCustomDateTime('');
                  }}
                  className="field !w-32 shrink-0 !px-2.5"
                >
                  <option value="1">+24 horas</option>
                  <option value="3">+3 días</option>
                  <option value="7">+7 días</option>
                  <option value="14">+14 días</option>
                  <option value="30">+30 días</option>
                </select>
                <input
                  type="datetime-local"
                  aria-label="Fecha de vencimiento personalizada"
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  className="field min-w-0 !px-2.5"
                />
              </div>
            </div>
          </div>

          <IPFSManager
            label="Acuerdo de servicio"
            helperText="El documento queda guardado en IPFS y vinculado a este pago."
            currentCid={agreementCID}
            onCidGenerated={(cid) => setAgreementCID(cid)}
            accentColor="emerald"
          />

          {/* Garante designado (opcional) */}
          <div
            className={`rounded-2xl p-4 transition-colors ${
              withGuarantor ? 'bg-mango-100' : 'bg-slate-100'
            }`}
          >
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={withGuarantor}
                onChange={(e) => setWithGuarantor(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0"
              />
              <span>
                <span className="flex items-center gap-1.5 text-sm font-bold">
                  <ShieldCheck className="h-4 w-4 text-mango-600" />
                  Añadir un garante (opcional)
                </span>
                <span className="mt-0.5 block text-sm text-slate-600">
                  La cuenta que elijas recibe la invitación en su vista de Garante y respalda el pago depositando ETH
                  antes del vencimiento.
                </span>
              </span>
            </label>

            {withGuarantor && (
              <div className="mt-3 animate-fade-in space-y-2 pl-7">
                <input
                  id="cp-guarantor"
                  type="text"
                  aria-label="Dirección del garante"
                  aria-invalid={!!guarantorError}
                  value={guarantorInput}
                  onChange={(e) => setGuarantorInput(e.target.value)}
                  placeholder="0x... dirección del garante"
                  className={`field font-mono ${
                    guarantorError && guarantorTrim ? '!border-coral-500' : ''
                  }`}
                />
                {guarantorError && guarantorTrim && <p className="text-sm text-coral-600">{guarantorError}</p>}
                {guarantorIsMe && (
                  <p className="text-sm text-mango-800">
                    Eres tú mismo: el contrato lo permite, pero no aporta el respaldo de un tercero.
                  </p>
                )}
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                  <li>
                    La designación se guarda en el registro de actividad, no en el contrato. Hasta que el garante
                    deposite, otra cuenta podría ocupar el lugar llamando directamente al contrato.
                  </li>
                  <li>
                    Con garante, el pago se crea sin depositar: si estuviera pagado por completo, el contrato ya no acepta
                    garantías. Podrás fondearlo después con «Depositar».
                  </li>
                </ul>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label
              className={`inline-flex items-center gap-2.5 text-sm text-slate-800 ${
                withGuarantor ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
              }`}
              title={withGuarantor ? 'Con garante designado el pago se crea sin depositar' : undefined}
            >
              <input
                type="checkbox"
                checked={effectiveFund}
                disabled={withGuarantor}
                onChange={(e) => setFundImmediately(e.target.checked)}
                className="h-5 w-5 shrink-0"
              />
              <span>Depositar el importe completo al crear</span>
            </label>

            <button
              type="submit"
              disabled={creating || !agreementCID.trim() || slashedCount > 0 || !!guarantorError}
              title={slashedCount > 0 ? 'Cuenta penalizada: no puede crear pagos' : undefined}
              className="btn btn-primary px-6 py-3 text-base"
            >
              <PlusCircle className="h-5 w-5" />
              <span>
                {creating
                  ? 'Procesando...'
                  : effectiveFund
                  ? `Crear y depositar ${amountEth || '0'} ETH`
                  : `Crear compromiso de ${amountEth || '0'} ETH`}
              </span>
            </button>
          </div>
        </form>

        <PaymentTicket
          amountEth={amountEth}
          beneficiary={beneficiary.trim()}
          dueDate={customDateTime ? new Date(customDateTime) : new Date(Date.now() + Math.max(1, parseInt(dueDays, 10) || 7) * 86400000)}
          hasAgreement={!!agreementCID.trim()}
          guarantor={withGuarantor ? guarantorTrim : ''}
          willFund={effectiveFund}
        />
        </div>
      </div>

      {/* Mis deudas */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold">Mis pagos</h2>
            <p className="text-sm text-slate-600">
              Deposita fondos, revisa entregas y aprueba todo o una parte.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnlyMyDebts(!onlyMyDebts)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition ${
              onlyMyDebts ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-700 hover:text-slate-900'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>{onlyMyDebts ? 'Solo los míos' : 'Todos los pagos'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {visiblePayments.map((payment) => {
            const mine = isDebtor(payment, account);
            const crossPayAvailable =
              mine &&
              !payment.claimed &&
              !isLinkedDebt(payment) &&
              !isFullyPaid(payment) &&
              hasReceivables &&
              payments.some((r) => !crossPayProblem(r, payment, account));

            return (
              <div
                key={payment.id}
                className="panel p-5 transition hover:border-indigo-300 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(payment)}
                        className="font-display text-xl font-extrabold hover:text-indigo-600"
                        title="Ver todos los datos del pago"
                      >
                        Pago {payment.shortId}
                      </button>
                      <StatusBadge payment={payment} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      Para <span className="font-mono text-slate-900">{shortAddress(payment.beneficiary)}</span>
                      {!mine && (
                        <>
                          {' '}de <span className="font-mono text-slate-900">{shortAddress(payment.debtor)}</span>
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

                <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-2xl bg-slate-100 px-4 py-3">
                    <div className="flex items-center justify-between text-sm">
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
                  <div
                    className={`rounded-2xl px-4 py-3 ${
                      payment.deliverableCID ? 'bg-emerald-100' : 'bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-bold">Entrega del proveedor</span>
                      {payment.deliverableCID ? (
                        <a
                          href={getIpfsGatewayUrl(payment.deliverableCID)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline"
                        >
                          <span>Revisar</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-sm text-slate-600">Pendiente</span>
                      )}
                    </div>
                    <p className={`mt-0.5 truncate text-xs text-slate-600 ${payment.deliverableCID ? 'font-mono' : ''}`}>
                      {payment.deliverableCID || 'El proveedor aún no ha entregado'}
                    </p>
                  </div>
                </div>

                <PaymentRelations payment={payment} index={index} />

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <ActionButton
                      onClick={() => onOpenDetail(payment)}
                      icon={<Info className="h-3.5 w-3.5 text-indigo-600" />}
                      label="Detalle"
                    />
                    <ActionButton
                      onClick={() => onSelectPaymentForLog(payment.id)}
                      icon={<Filter className="h-3.5 w-3.5" />}
                      label="Actividad"
                    />
                  </div>

                  {mine && !payment.claimed && (
                    <div className="flex flex-wrap items-center gap-2">
                      {canFund(payment, account) && (
                        <ActionButton
                          tone="emerald"
                          onClick={() => onOpenFundModal(payment)}
                          icon={<Wallet className="h-3.5 w-3.5" />}
                          label="Depositar"
                        />
                      )}
                      {crossPayAvailable && (
                        <ActionButton
                          tone="violet"
                          onClick={() => onOpenCrossPayModal(payment)}
                          icon={<Link2 className="h-3.5 w-3.5" />}
                          label="Saldar con un cobro"
                        />
                      )}
                      {canDispute(payment, account) && (
                        <ActionButton
                          tone="rose"
                          onClick={() => onOpenDisputeModal(payment)}
                          icon={<Gavel className="h-3.5 w-3.5" />}
                          label="Disputar"
                        />
                      )}
                      {canUndispute(payment, account) && (
                        <ActionButton
                          tone="amber"
                          onClick={() => onUndispute(payment.id).catch(() => undefined)}
                          icon={<Undo2 className="h-3.5 w-3.5" />}
                          label="Retirar disputa"
                        />
                      )}
                      {canSplitApprove(payment, account) && (
                        <ActionButton
                          tone="emerald"
                          onClick={() => onOpenSplitModal(payment)}
                          icon={<Scissors className="h-3.5 w-3.5" />}
                          label="Aprobar una parte"
                        />
                      )}
                      {canApprove(payment, account) && (
                        <ActionButton
                          tone="primary"
                          onClick={() => onApprove(payment.id).catch(() => undefined)}
                          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          label="Aprobar entrega"
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {visiblePayments.length === 0 && (
            <EmptyState
              image={emptyImg}
              title={account ? 'Todavía no hay pagos aquí' : 'Conecta MetaMask para ver tus pagos'}
              text={account ? 'Crea el primero con el formulario de arriba.' : undefined}
            />
          )}
        </div>
      </div>
    </div>
  );
};
