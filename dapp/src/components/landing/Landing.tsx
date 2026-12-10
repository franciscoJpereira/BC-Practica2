import React from 'react';
import { Wallet } from 'lucide-react';
import { UserRole } from '../../types/payment';
import { addresses } from '../../contracts/addresses';
import { HeroVault } from './HeroVault';
import { HowItWorks } from './HowItWorks';
import { RolePanels } from './RolePanels';
import coinsImg from '../../assets/img/monedas.webp';

interface LandingProps {
  connected: boolean;
  contractAddress: string;
  onConnect: () => void;
  onEnterPanel: () => void;
  onEnterAs: (role: UserRole) => void;
}

const SITUATIONS = [
  { q: 'Solo está lista una parte', a: 'El cliente aprueba un importe parcial. El proveedor cobra ese hito y el resto sigue su curso.' },
  { q: 'La entrega no cumple lo acordado', a: 'El cliente abre una disputa con su motivo y el cobro queda en pausa hasta que la retire.' },
  { q: 'El cliente no paga a tiempo', a: 'Si hay entrega, el proveedor puede quedarse con la garantía y el cliente no puede crear pagos nuevos hasta ponerse al día.' },
  { q: 'Debes dinero, pero también te deben', a: 'Salda tu deuda con un cobro pendiente, sin adelantar fondos.' },
];

/** Portada comercial. No lee ni escribe en el contrato: solo lleva al panel. */
export const Landing: React.FC<LandingProps> = ({ connected, contractAddress, onConnect, onEnterPanel, onEnterAs }) => {
  const mainCta = connected ? (
    <button type="button" onClick={onEnterPanel} className="btn btn-primary px-7 py-4 text-lg">
      Entrar al panel
    </button>
  ) : (
    <button type="button" onClick={onConnect} className="btn btn-primary px-7 py-4 text-lg">
      <Wallet className="h-5 w-5" />
      Conectar MetaMask
    </button>
  );

  return (
    <main>
      <section className="overflow-hidden bg-indigo-200">
        <div className="mx-auto grid max-w-[84rem] items-center gap-6 px-5 pb-12 pt-10 sm:px-8 lg:min-h-[calc(100vh-4.75rem)] lg:grid-cols-[1fr_1.12fr] lg:pb-14 lg:pt-4">
          <div className="animate-pop-in">
            <h1 className="text-[clamp(2.9rem,6.2vw,5.9rem)] font-black leading-[.94] tracking-[-.03em]">
              El dinero espera a que el trabajo esté hecho
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-indigo-950 sm:text-xl">
              El cliente deposita en un contrato inteligente y el proveedor cobra cuando entrega. Sin intermediarios y
              con un garante si hace falta.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              {mainCta}
              <a
                href="#como-funciona"
                className="rounded-lg px-2 py-2 text-lg font-bold underline decoration-2 underline-offset-4 hover:decoration-mango-500"
              >
                Ver cómo funciona
              </a>
            </div>
          </div>
          <HeroVault />
        </div>
      </section>

      <HowItWorks />
      <RolePanels onEnterAs={onEnterAs} />

      <section className="bg-mango-100 py-20 sm:py-28">
        <div className="mx-auto grid max-w-[84rem] gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1.5fr]">
          <h2 className="text-4xl font-extrabold leading-[1.02] sm:text-6xl">¿Y si algo se tuerce?</h2>
          <dl className="divide-y-2 divide-mango-300 border-y-2 border-mango-300">
            {SITUATIONS.map((s) => (
              <div key={s.q} className="grid gap-2 py-6 sm:grid-cols-[1fr_1.35fr] sm:gap-8">
                <dt className="font-display text-xl font-extrabold leading-tight sm:text-2xl">{s.q}</dt>
                <dd className="text-base leading-relaxed text-slate-700 sm:text-lg">{s.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="overflow-hidden bg-indigo-600 text-white">
        <div className="mx-auto flex max-w-[84rem] flex-col items-center justify-between gap-4 px-5 pt-16 sm:px-8 lg:flex-row lg:pt-10">
          <div className="lg:pb-10">
            <h2 className="max-w-[16ch] text-5xl font-black leading-[.96] tracking-[-.02em] sm:text-7xl">
              Tu próximo trato, con el pago resuelto
            </h2>
            <button
              type="button"
              onClick={connected ? onEnterPanel : onConnect}
              className="btn mt-8 bg-mango-400 px-7 py-4 text-lg text-indigo-950 shadow-key hover:bg-mango-300"
            >
              {connected ? 'Entrar al panel' : 'Conectar MetaMask'}
            </button>
          </div>
          <img src={coinsImg} alt="" width={720} height={720} loading="lazy" className="w-[20rem] sm:w-[30rem]" />
        </div>
      </section>

      <footer className="bg-indigo-950 text-indigo-200">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm sm:px-8">
          <span>Funciona en {addresses.chainName}, la red de pruebas de Ethereum. Los documentos se guardan en IPFS.</span>
          <a
            href={`${addresses.explorerUrl}/address/${contractAddress}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-white underline underline-offset-4"
          >
            Ver el contrato en Etherscan
          </a>
        </div>
      </footer>
    </main>
  );
};
