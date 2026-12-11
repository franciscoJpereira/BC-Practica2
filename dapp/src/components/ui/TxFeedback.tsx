import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ExternalLink, X } from 'lucide-react';
import { addresses } from '../../contracts/addresses';
import { BrandMark } from './BrandMark';
import { prefersReducedMotion } from './CountUp';
import coinImg from '../../assets/img/moneda.webp';
import contractImg from '../../assets/img/contrato.webp';
import coinsImg from '../../assets/img/monedas.webp';

interface TxFeedbackProps {
  txPending: string | null;
  lastTxHash: string | null;
  error: string | null;
  onDismissError: () => void;
  /** Con una ventana abierta, el aviso de éxito anterior se retira para no taparla */
  modalOpen: boolean;
}

/** Quita el nombre de la función del contrato del texto de progreso: "Cobrando el pago #1 (claim)..." */
const friendly = (label: string) => label.replace(/\s*\([A-Za-z]+\)(?=\.{3}$|…$)/, '');

const DONE: [RegExp, string][] = [
  [/^Creando/, 'Pago creado'],
  [/^Depositando.*garantía/, 'Garantía depositada'],
  [/^Depositando/, 'Depósito confirmado'],
  [/^Aprobando/, 'Entrega aprobada'],
  [/^Abriendo disputa/, 'Disputa abierta'],
  [/^Retirando la disputa/, 'Disputa retirada'],
  [/^Saldando/, 'Deuda vinculada a tu cobro'],
  [/^Registrando/, 'Entrega registrada'],
  [/^Cobrando/, 'Cobro recibido'],
  [/^Penalizando/, 'Cliente penalizado'],
  [/^Ejecutando/, 'Garantía cobrada'],
  [/^Retirando la garantía/, 'Garantía recuperada'],
];
const MOVES_MONEY = /^(Depositando|Cobrando|Ejecutando|Retirando la garantía)/;

/** Avisos flotantes: firma y espera, éxito y error. Observa el estado del hook, no lo modifica. */
export const TxFeedback: React.FC<TxFeedbackProps> = ({ txPending, lastTxHash, error, onDismissError, modalOpen }) => {
  const [done, setDone] = useState<{ hash: string; title: string; coins: boolean } | null>(null);
  const prevPending = useRef<string | null>(null);
  const celebrated = useRef<string | null>(null);

  useEffect(() => {
    const finished = prevPending.current;
    prevPending.current = txPending;
    if (txPending) {
      setDone(null);
      return;
    }
    if (finished && !error && lastTxHash && lastTxHash !== celebrated.current) {
      setDone({
        hash: lastTxHash,
        title: DONE.find(([re]) => re.test(finished))?.[1] ?? 'Transacción confirmada',
        coins: MOVES_MONEY.test(finished),
      });
    }
    if (finished) celebrated.current = lastTxHash;
  }, [txPending, lastTxHash, error]);

  useEffect(() => {
    if (modalOpen) setDone(null);
  }, [modalOpen]);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 9000);
    return () => clearTimeout(t);
  }, [done]);

  return (
    <>
      {done?.coins && !prefersReducedMotion() && (
        <div key={done.hash} className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <img
              key={i}
              src={coinImg}
              alt=""
              className="absolute top-0"
              style={
                {
                  left: `${(i * 37 + 4) % 97}%`,
                  width: 34 + ((i * 13) % 38),
                  animation: `coin-fall ${1.7 + ((i * 7) % 10) / 10}s cubic-bezier(.45,.05,.8,.6) ${(i % 6) * 0.12}s both`,
                  '--spin': `${i % 2 ? '-' : ''}${260 + i * 20}deg`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-3 px-4">
        {error && (
          <div
            role="alert"
            className="pointer-events-auto flex w-full max-w-xl animate-pop-in items-start gap-3 rounded-2xl bg-white p-4 text-sm text-slate-900 shadow-lift ring-2 ring-coral-500"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-coral-600" />
            <span className="min-w-0 flex-1 break-words">{error}</span>
            <button type="button" aria-label="Cerrar aviso" onClick={onDismissError} className="rounded-lg p-1 hover:bg-slate-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {txPending && (
          <div
            role="status"
            className="flex w-full max-w-xl animate-pop-in items-center gap-4 overflow-hidden rounded-2xl bg-indigo-950 p-4 text-white shadow-lift"
          >
            <BrandMark className="h-12 w-12 shrink-0" busy />
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold leading-tight">{friendly(txPending)}</p>
              <p className="text-sm text-indigo-200">Confirma en MetaMask y espera a que la red lo registre.</p>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full w-1/3 animate-bar-slide rounded-full bg-mango-400" />
              </div>
            </div>
          </div>
        )}

        {done && !txPending && (
          <div
            role="status"
            className="pointer-events-auto flex w-full max-w-xl animate-pop-in items-center gap-4 rounded-2xl bg-emerald-200 p-3 pr-4 text-emerald-950 shadow-lift"
          >
            <img src={done.coins ? coinsImg : contractImg} alt="" className="-my-4 h-24 w-24 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-extrabold leading-tight">{done.title}</p>
              <a
                href={`${addresses.explorerUrl}/tx/${done.hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-2"
              >
                Ver la transacción en Etherscan <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <button type="button" aria-label="Cerrar aviso" onClick={() => setDone(null)} className="rounded-lg p-1 hover:bg-emerald-300">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </>
  );
};
