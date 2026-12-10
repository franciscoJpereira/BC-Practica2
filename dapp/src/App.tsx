import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useDelayedPayment } from './hooks/useDelayedPayment';
import { Navbar } from './components/Navbar';
import { ClientDashboard } from './components/ClientDashboard';
import { ProviderDashboard } from './components/ProviderDashboard';
import { GuarantorDashboard } from './components/GuarantorDashboard';
import { IpfsActivityTimeline } from './components/IpfsActivityTimeline';
import { SplitApproveModal } from './components/SplitApproveModal';
import { FundPaymentModal } from './components/FundPaymentModal';
import { DisputeModal } from './components/DisputeModal';
import { CrossPayModal } from './components/CrossPayModal';
import { GuaranteeModal } from './components/GuaranteeModal';
import { PaymentDetailModal } from './components/PaymentDetailModal';
import { Landing } from './components/landing/Landing';
import { TxFeedback } from './components/ui/TxFeedback';
import { PaymentRecord, UserRole } from './types/payment';
import { buildIndex } from './utils/paymentRules';
import { addresses } from './contracts/addresses';

/** Vista actual. Va en el hash para que recargar o volver atrás funcione. */
type View = 'home' | 'panel';
const viewFromHash = (): View => (window.location.hash === '#panel' ? 'panel' : 'home');

type ModalKind = 'fund' | 'split' | 'dispute' | 'crossPay' | 'guarantee' | 'detail';

export function App() {
  const dp = useDelayedPayment();
  const { account, payments, role, error, setError, txPending, lastTxHash } = dp;
  const index = useMemo(() => buildIndex(payments), [payments]);

  const [modal, setModal] = useState<{ kind: ModalKind; paymentId: string } | null>(null);
  const [logFilterId, setLogFilterId] = useState<string>('ALL');

  // El modal guarda solo el ID: así siempre muestra el estado más reciente del pago
  const open = (kind: ModalKind) => (p: PaymentRecord) => setModal({ kind, paymentId: p.id });
  const close = () => setModal(null);
  const target = modal ? index.get(modal.paymentId) : undefined;

  // Navegación entre la portada y el panel (solo presentación)
  const [view, setView] = useState<View>(viewFromHash);
  const enterOnConnect = useRef<boolean>(false);

  useEffect(() => {
    const sync = () => setView(viewFromHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const goPanel = () => {
    window.location.hash = 'panel';
    setView('panel');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const goHome = () => {
    window.history.pushState(null, '', window.location.pathname + window.location.search);
    setView('home');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const enterAs = (r: UserRole) => {
    dp.setRole(r);
    goPanel();
  };
  // Desde la portada, conectar la wallet lleva al panel en cuanto hay cuenta
  const connect = async () => {
    enterOnConnect.current = true;
    await dp.connectWallet();
    enterOnConnect.current = false;
  };
  useEffect(() => {
    if (account && enterOnConnect.current) goPanel();
  }, [account]);

  return (
    <div className="flex min-h-screen flex-col text-slate-900">
      <Navbar
        account={account}
        networkName={dp.networkName}
        role={role}
        onRoleChange={dp.setRole}
        contractAddress={dp.contractAddress}
        onContractAddressChange={dp.setContractAddress}
        startBlock={dp.startBlock}
        onStartBlockChange={dp.setStartBlock}
        isContractDeployed={dp.isContractDeployed}
        onConnectWallet={connect}
        onRefresh={dp.refreshPayments}
        view={view}
        syncing={dp.loading}
        onGoHome={goHome}
        onGoPanel={goPanel}
      />

      <TxFeedback
        txPending={txPending}
        lastTxHash={lastTxHash}
        error={error}
        onDismissError={() => setError(null)}
        modalOpen={!!modal}
      />

      {view === 'home' && (
        <Landing
          connected={!!account}
          contractAddress={dp.contractAddress}
          onConnect={connect}
          onEnterPanel={goPanel}
          onEnterAs={enterAs}
        />
      )}

      {view === 'panel' && (
        <>
          {/* Avisos de red y de contrato */}
          <div className="mx-auto w-full max-w-[84rem] space-y-2 px-4 pt-4 empty:hidden sm:px-8">
            {dp.wrongNetwork && account && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-mango-200 px-4 py-3 text-sm text-mango-900">
                <AlertCircle className="h-5 w-5 shrink-0 text-mango-700" />
                <span className="flex-1">
                  MetaMask está en la red {dp.networkName}, pero el contrato está desplegado en {dp.expectedNetwork}.
                </span>
                <button
                  type="button"
                  onClick={() => dp.switchToExpectedNetwork()}
                  className="btn bg-indigo-950 text-white hover:bg-indigo-900"
                >
                  Cambiar a {dp.expectedNetwork}
                </button>
              </div>
            )}

            {!dp.isContractDeployed && account && !dp.wrongNetwork && (
              <div className="flex items-center gap-3 rounded-2xl bg-mango-200 px-4 py-3 text-sm text-mango-900">
                <AlertCircle className="h-5 w-5 shrink-0 text-mango-700" />
                <span>
                  No hay un contrato DelayPayment en {dp.contractAddress} para la red {dp.networkName}. Configura la
                  dirección con el engranaje de la barra superior.
                </span>
              </div>
            )}
          </div>

          <main className="mx-auto w-full max-w-[84rem] flex-1 px-4 py-6 sm:px-8">
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
              <div key={role} className="min-w-0 animate-fade-in">
                {role === 'client' && (
                  <ClientDashboard
                    account={account}
                    payments={payments}
                    index={index}
                    slashedCount={dp.slashedCount}
                    onCreatePayment={dp.createPayment}
                    onApprove={dp.approvePayment}
                    onUndispute={dp.undisputePayment}
                    onOpenFundModal={open('fund')}
                    onOpenSplitModal={open('split')}
                    onOpenDisputeModal={open('dispute')}
                    onOpenCrossPayModal={open('crossPay')}
                    onOpenDetail={open('detail')}
                    onSelectPaymentForLog={setLogFilterId}
                  />
                )}
                {role === 'provider' && (
                  <ProviderDashboard
                    account={account}
                    payments={payments}
                    index={index}
                    onSubmitDeliverable={dp.submitDeliverable}
                    onClaimPayment={dp.claimPayment}
                    onSlashPayer={dp.slashPayer}
                    onExecuteGuarantee={dp.executeGuarantee}
                    onOpenDetail={open('detail')}
                    onSelectPaymentForLog={setLogFilterId}
                  />
                )}
                {role === 'guarantor' && (
                  <GuarantorDashboard
                    account={account}
                    payments={payments}
                    index={index}
                    onOpenGuaranteeModal={open('guarantee')}
                    onWithdrawGuarantee={dp.withdrawGuarantee}
                    onOpenDetail={open('detail')}
                    onSelectPaymentForLog={setLogFilterId}
                  />
                )}
              </div>

              <div className="min-w-0">
                <IpfsActivityTimeline
                  account={account}
                  role={role}
                  payments={payments}
                  selectedPaymentId={logFilterId}
                  onSelectPaymentId={setLogFilterId}
                />
              </div>
            </div>

            {lastTxHash && !txPending && (
              <div className="mt-6 flex items-center gap-2 text-xs text-slate-600">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="shrink-0">Última transacción confirmada:</span>
                <a
                  href={`${addresses.explorerUrl}/tx/${lastTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate font-mono text-indigo-700 underline-offset-2 hover:underline"
                >
                  {lastTxHash}
                </a>
              </div>
            )}
          </main>
        </>
      )}

      {/* Modales: se montan solo con un pago seleccionado */}
      {target && modal?.kind === 'fund' && (
        <FundPaymentModal payment={target} onClose={close} onConfirmFund={dp.fundPayment} />
      )}
      {target && modal?.kind === 'split' && (
        <SplitApproveModal payment={target} onClose={close} onConfirmSplit={dp.splitAndApproveMilestone} />
      )}
      {target && modal?.kind === 'dispute' && (
        <DisputeModal payment={target} index={index} onClose={close} onConfirmDispute={dp.disputePayment} />
      )}
      {target && modal?.kind === 'crossPay' && (
        <CrossPayModal
          debt={target}
          account={account}
          payments={payments}
          onClose={close}
          onConfirm={dp.payWithPayment}
        />
      )}
      {target && modal?.kind === 'guarantee' && (
        <GuaranteeModal payment={target} onClose={close} onConfirm={dp.addGuarantor} />
      )}
      {target && modal?.kind === 'detail' && (
        <PaymentDetailModal payment={target} index={index} contractAddress={dp.contractAddress} onClose={close} />
      )}
    </div>
  );
}

export default App;
