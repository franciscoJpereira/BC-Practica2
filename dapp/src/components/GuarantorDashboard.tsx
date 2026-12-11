import React, { useState } from 'react';
import { ShieldCheck, Search, Undo2, Info, Filter, MailOpen, Lock } from 'lucide-react';
import { PaymentRecord } from '../types/payment';
import {
  PaymentIndex,
  canWithdrawGuarantee,
  guaranteeLocked,
  guarantorProblem,
  isGuarantorOf,
  isInvitedGuarantor,
  reservedForOther,
  shortAddress,
} from '../utils/paymentRules';
import { ActionButton, PaymentRelations, StatusBadge } from './PaymentBadges';
import { RoleHeader, EmptyState } from './ui/RoleHeader';
import { PaymentJourney } from './ui/PaymentJourney';
import shieldImg from '../assets/img/escudo.webp';
import emptyImg from '../assets/img/caja-vacia.webp';

interface GuarantorDashboardProps {
  account: string;
  payments: PaymentRecord[];
  index: PaymentIndex;
  onOpenGuaranteeModal: (payment: PaymentRecord) => void;
  onWithdrawGuarantee: (paymentId: string) => Promise<unknown>;
  onOpenDetail: (payment: PaymentRecord) => void;
  onSelectPaymentForLog: (paymentId: string) => void;
}

const Card: React.FC<{ payment: PaymentRecord; index: PaymentIndex; children: React.ReactNode; onOpenDetail: () => void }> = ({
  payment,
  index,
  children,
  onOpenDetail,
}) => (
  <div className="panel p-5 transition hover:border-mango-400 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenDetail}
            className="font-display text-xl font-extrabold hover:text-indigo-600"
          >
            Pago {payment.shortId}
          </button>
          <StatusBadge payment={payment} />
        </div>
        <p className="mt-1 text-sm text-slate-600">
          <span className="font-mono text-slate-900">{shortAddress(payment.debtor)}</span> paga a{' '}
          <span className="font-mono text-slate-900">{shortAddress(payment.beneficiary)}</span>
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
    <PaymentRelations payment={payment} index={index} />
    <div className="mt-4 flex flex-wrap items-center justify-end gap-2">{children}</div>
  </div>
);

/**
 * Vista del garante: respaldar pagos abiertos con un depósito (addGuarantor)
 * y recuperarlo cuando la deuda se resuelve (withdrawGuarantee).
 */
export const GuarantorDashboard: React.FC<GuarantorDashboardProps> = ({
  account,
  payments,
  index,
  onOpenGuaranteeModal,
  onWithdrawGuarantee,
  onOpenDetail,
  onSelectPaymentForLog,
}) => {
  const [search, setSearch] = useState<string>('');

  const myGuarantees = payments.filter((p) => account && isGuarantorOf(p, account));
  const lockedEth = myGuarantees
    .filter(guaranteeLocked)
    .reduce((acc, p) => acc + (parseFloat(p.guarantorAmountEth) || 0), 0);
  const withdrawable = myGuarantees.filter((p) => canWithdrawGuarantee(p, account));

  // Invitaciones: el deudor me designó como garante y aún puedo depositar.
  const invitations = payments.filter((p) => account && isInvitedGuarantor(p, account));

  const term = search.trim().toLowerCase();
  const openToGuarantee = payments.filter(
    (p) =>
      !guarantorProblem(p, account) &&
      !invitations.includes(p) &&
      (!term || p.id.includes(term) || p.debtor.toLowerCase().includes(term) || p.beneficiary.toLowerCase().includes(term))
  );

  return (
    <div className="space-y-6">
      <RoleHeader
        role="guarantor"
        title="Respalda un trato"
        text="Deposita una garantía para un pago y recupérala cuando el cliente cumpla."
        stats={[
          { label: 'En garantía', value: lockedEth, decimals: 4, unit: 'ETH' },
          { label: 'Pagos que respaldas', value: myGuarantees.length },
          { label: 'Listas para recuperar', value: withdrawable.length },
        ]}
      />

      {/* Invitaciones del deudor */}
      {invitations.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-extrabold">
              <MailOpen className="h-6 w-6 text-mango-600" />
              Te invitaron a garantizar
              <span className="rounded-full bg-mango-400 px-2.5 py-0.5 text-sm font-bold">
                {invitations.length}
              </span>
            </h2>
            <p className="text-sm text-slate-600">
              El cliente te eligió como garante al crear el pago. Tu lugar queda confirmado cuando depositas la garantía.
            </p>
          </div>
          {invitations.map((p) => (
            <div key={p.id} className="rounded-3xl ring-[3px] ring-mango-400">
              <Card payment={p} index={index} onOpenDetail={() => onOpenDetail(p)}>
                <ActionButton
                  onClick={() => onOpenDetail(p)}
                  icon={<Info className="h-3.5 w-3.5 text-indigo-600" />}
                  label="Detalle"
                />
                <ActionButton
                  tone="amber"
                  onClick={() => onOpenGuaranteeModal(p)}
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  label="Aceptar y depositar"
                />
              </Card>
            </div>
          ))}
        </section>
      )}

      {/* Mis garantías */}
      <section className="space-y-3">
        <div>
          <h2 className="text-2xl font-extrabold">Mis garantías</h2>
          <p className="text-sm text-slate-600">
            Recuperas tu depósito cuando el cliente deposita el total o el pago se cobra. Si no paga a tiempo, el proveedor puede quedárselo.
          </p>
        </div>
        {myGuarantees.length === 0 ? (
          <EmptyState
            image={shieldImg}
            title={account ? 'Todavía no respaldas ningún pago' : 'Conecta MetaMask para ver tus garantías'}
            text={account ? 'Elige uno de los pagos abiertos de abajo.' : undefined}
          />
        ) : (
          myGuarantees.map((p) => (
            <Card key={p.id} payment={p} index={index} onOpenDetail={() => onOpenDetail(p)}>
              <ActionButton
                onClick={() => onSelectPaymentForLog(p.id)}
                icon={<Filter className="h-3.5 w-3.5" />}
                label="Actividad"
              />
              <ActionButton
                tone="emerald"
                disabled={!canWithdrawGuarantee(p, account)}
                title={
                  canWithdrawGuarantee(p, account)
                    ? 'withdrawGuarantee: devuelve tu depósito'
                    : guaranteeLocked(p)
                    ? 'Disponible cuando el pago esté depositado por completo o cobrado'
                    : 'No queda depósito: ya se retiró o se ejecutó'
                }
                onClick={() => onWithdrawGuarantee(p.id).catch(() => undefined)}
                icon={<Undo2 className="h-3.5 w-3.5" />}
                label={guaranteeLocked(p) ? `Retirar ${p.guarantorAmountEth} ETH` : 'Sin depósito'}
              />
            </Card>
          ))
        )}
      </section>

      {/* Pagos abiertos a garantía */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold">Pagos que puedes garantizar</h2>
            <p className="text-sm text-slate-600">
              Pagos abiertos que todavía no tienen garante ni han vencido.
            </p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              aria-label="Buscar pago por ID o dirección"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por ID o dirección"
              className="field !w-72 !pl-10"
            />
          </div>
        </div>
        {openToGuarantee.length === 0 ? (
          <EmptyState image={emptyImg} title="Ahora no hay pagos que respaldar" />
        ) : (
          openToGuarantee.map((p) => (
            <Card key={p.id} payment={p} index={index} onOpenDetail={() => onOpenDetail(p)}>
              <ActionButton
                onClick={() => onOpenDetail(p)}
                icon={<Info className="h-3.5 w-3.5 text-indigo-600" />}
                label="Detalle"
              />
              {reservedForOther(p, account) ? (
                <ActionButton
                  disabled
                  onClick={() => undefined}
                  title="El deudor designó a otra cuenta como garante de este pago"
                  icon={<Lock className="h-3.5 w-3.5" />}
                  label="Reservado"
                />
              ) : (
                <ActionButton
                  tone="primary"
                  onClick={() => onOpenGuaranteeModal(p)}
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  label="Garantizar"
                />
              )}
            </Card>
          ))
        )}
      </section>
    </div>
  );
};
