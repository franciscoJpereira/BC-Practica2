import React, { useEffect, useState } from 'react';
import {
  Wallet,
  Briefcase,
  UserCheck,
  ShieldHalf,
  Server,
  Settings,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  LayoutDashboard,
} from 'lucide-react';
import { UserRole } from '../types/payment';
import { checkKuboStatus } from '../services/ipfsService';
import { BrandMark } from './ui/BrandMark';

interface NavbarProps {
  account: string;
  networkName: string;
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
  contractAddress: string;
  onContractAddressChange: (addr: string) => void;
  startBlock?: number;
  onStartBlockChange?: (block: number) => void;
  isContractDeployed: boolean;
  onConnectWallet: () => void;
  onRefresh: () => void;
  view: 'home' | 'panel';
  syncing: boolean;
  onGoHome: () => void;
  onGoPanel: () => void;
}

const ROLE_TABS: { role: UserRole; label: string; icon: React.ReactNode }[] = [
  { role: 'client', label: 'Cliente', icon: <Briefcase className="hidden h-4 w-4 sm:block" /> },
  { role: 'provider', label: 'Proveedor', icon: <UserCheck className="hidden h-4 w-4 sm:block" /> },
  { role: 'guarantor', label: 'Garante', icon: <ShieldHalf className="hidden h-4 w-4 sm:block" /> },
];
const ROLE_PILL: Record<UserRole, string> = {
  client: 'bg-indigo-600',
  provider: 'bg-emerald-700',
  guarantor: 'bg-mango-400',
};

export const Navbar: React.FC<NavbarProps> = ({
  account,
  networkName,
  role,
  onRoleChange,
  contractAddress,
  onContractAddressChange,
  startBlock = 0,
  onStartBlockChange,
  isContractDeployed,
  onConnectWallet,
  onRefresh,
  view,
  syncing,
  onGoHome,
  onGoPanel,
}) => {
  const [kuboOnline, setKuboOnline] = useState<boolean>(false);
  const [kuboVersion, setKuboVersion] = useState<string>('');
  const [showConfig, setShowConfig] = useState<boolean>(false);
  const [tempAddress, setTempAddress] = useState<string>(contractAddress);
  const [tempStartBlock, setTempStartBlock] = useState<string>(startBlock ? String(startBlock) : '');

  useEffect(() => {
    setTempAddress(contractAddress);
  }, [contractAddress]);

  useEffect(() => {
    setTempStartBlock(startBlock ? String(startBlock) : '');
  }, [startBlock]);

  useEffect(() => {
    let mounted = true;
    const verifyKubo = async () => {
      const status = await checkKuboStatus();
      if (mounted) {
        setKuboOnline(status.online);
        setKuboVersion(status.agentVersion || '');
      }
    };
    verifyKubo();
    const timer = setInterval(verifyKubo, 12000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  const handleSaveContract = (e: React.FormEvent) => {
    e.preventDefault();
    onContractAddressChange(tempAddress);
    if (onStartBlockChange) {
      const parsed = parseInt(tempStartBlock, 10);
      onStartBlockChange(isNaN(parsed) || parsed < 0 ? 0 : parsed);
    }
    setShowConfig(false);
  };

  const tabIndex = ROLE_TABS.findIndex((t) => t.role === role);
  const inPanel = view === 'panel';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-8">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 rounded-xl"
          title="Ir a la portada"
        >
          <BrandMark busy={syncing} />
          <span
            className={`font-display text-xl font-extrabold tracking-tight sm:text-2xl ${inPanel ? 'sr-only sm:not-sr-only' : ''}`}
          >
            DelayedPayment
          </span>
        </button>

        {!inPanel && (
          <nav className="hidden items-center gap-7 text-base font-semibold text-slate-700 lg:flex">
            <a href="#como-funciona" className="hover:text-indigo-600">
              Cómo funciona
            </a>
            <a href="#roles" className="hover:text-indigo-600">
              Para quién es
            </a>
          </nav>
        )}

        {/* Conmutador de rol: Cliente (deudor) / Proveedor (beneficiario) / Garante */}
        {inPanel && (
          <div className="relative order-last grid w-full grid-cols-3 rounded-2xl bg-slate-100 p-1 md:order-none md:w-auto">
            <span
              aria-hidden="true"
              className={`absolute bottom-1 left-1 top-1 w-[calc((100%-.5rem)/3)] rounded-xl transition-all duration-300 ease-[cubic-bezier(.3,1.3,.5,1)] ${ROLE_PILL[role]}`}
              style={{ transform: `translateX(${tabIndex * 100}%)` }}
            />
            {ROLE_TABS.map((t) => (
              <button
                key={t.role}
                type="button"
                aria-pressed={role === t.role}
                onClick={() => onRoleChange(t.role)}
                className={`relative flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                  role !== t.role
                    ? 'text-slate-600 hover:text-slate-900'
                    : t.role === 'guarantor'
                      ? 'text-indigo-950'
                      : 'text-white'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Indicadores de Infraestructura (Kubo + Smart Contract + MetaMask) */}
        <div className="flex items-center gap-2.5">
          {inPanel && (
            <>
              {/* Estado de IPFS Kubo 127.0.0.1:5001 */}
              <div
                title={
                  kuboOnline
                    ? `IPFS conectado (Kubo ${kuboVersion})`
                    : 'IPFS no responde: arranca Kubo para poder subir documentos'
                }
                className="hidden items-center gap-1.5 px-1 text-xs text-slate-600 xl:flex"
              >
                <Server className="h-3.5 w-3.5 text-slate-500" />
                <span>IPFS</span>
                <span className={`h-2.5 w-2.5 rounded-full ${kuboOnline ? 'bg-emerald-500' : 'bg-mango-400'}`} />
                <span className="sr-only">{kuboOnline ? 'conectado' : 'sin conexión, modo local'}</span>
              </div>

              {/* Botón configurar dirección del contrato */}
              <button
                type="button"
                onClick={() => {
                  setTempAddress(contractAddress);
                  setShowConfig(!showConfig);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                title={`Configurar el contrato (${contractAddress.slice(0, 6)}…${contractAddress.slice(-4)})`}
                aria-label="Configurar el contrato"
              >
                <Settings className="h-4 w-4" />
                {isContractDeployed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                )}
              </button>

              <button
                type="button"
                onClick={onRefresh}
                className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                title="Actualizar los datos desde la blockchain"
                aria-label="Actualizar"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              </button>
            </>
          )}

          {/* Botón MetaMask */}
          {account ? (
            <div
              className={`items-center gap-2.5 rounded-xl bg-emerald-100 px-3 py-1.5 ${inPanel ? 'flex' : 'hidden sm:flex'}`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <div className="text-left">
                <div className="font-mono text-xs font-semibold text-emerald-900">
                  {account.slice(0, 6)}…{account.slice(-4)}
                </div>
                <div className="text-xs leading-tight text-emerald-800">{networkName}</div>
              </div>
            </div>
          ) : (
            <button type="button" onClick={onConnectWallet} className="btn btn-primary">
              <Wallet className="h-4 w-4" />
              <span>
                Conectar<span className="hidden sm:inline"> MetaMask</span>
              </span>
            </button>
          )}
          {!inPanel && account && (
            <button type="button" onClick={onGoPanel} className="btn btn-primary">
              <LayoutDashboard className="h-4 w-4" />
              <span>Entrar al panel</span>
            </button>
          )}
        </div>
      </div>

      {/* Barra desplegable para actualizar dirección del contrato desplegado */}
      {showConfig && inPanel && (
        <div className="animate-fade-in border-t border-slate-200 bg-slate-50 px-4 py-4 sm:px-8">
          <form
            onSubmit={handleSaveContract}
            className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-between gap-3"
          >
            <div className="text-sm text-slate-700">
              <div className="font-bold text-slate-900">Dirección del contrato</div>
              <span className="text-slate-500">
                {isContractDeployed
                  ? 'Contrato detectado en la red actual'
                  : 'No hay contrato en esta dirección para la red de MetaMask'}
              </span>
            </div>
            <div className="flex flex-1 items-center gap-2 sm:max-w-2xl">
              <input
                type="text"
                value={tempAddress}
                onChange={(e) => setTempAddress(e.target.value)}
                placeholder="0x..."
                title="Dirección del contrato DelayedPayment.sol"
                className="field min-w-0 flex-1 font-mono text-xs"
              />
              <input
                type="number"
                value={tempStartBlock}
                onChange={(e) => setTempStartBlock(e.target.value)}
                placeholder="Bloque inicio (ej: 0)"
                title="Bloque de despliegue para acotar consultas de eventos (dejar vacío o 0 para auto-detectar)"
                className="field !w-40 font-mono text-xs"
              />
              <button type="submit" className="btn btn-primary">
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}
    </header>
  );
};
