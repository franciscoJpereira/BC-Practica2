import React from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  width?: 'md' | 'lg';
  /** Ilustración decorativa de la cabecera */
  image?: string;
  tone?: 'indigo' | 'emerald' | 'mango' | 'coral';
}

/** Contenedor común de las ventanas modales de la dApp. */
export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  icon,
  onClose,
  children,
  width = 'md',
  image,
  tone = 'indigo',
}) => {
  const toneBg = { indigo: 'bg-indigo-200', emerald: 'bg-emerald-200', mango: 'bg-mango-200', coral: 'bg-coral-100' }[tone];

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
  <div
    className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center overflow-y-auto bg-indigo-950/60 p-4"
    onClick={onClose}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      className={`w-full ${width === 'lg' ? 'max-w-xl' : 'max-w-lg'} my-auto animate-pop-in rounded-[2rem] bg-white shadow-lift`}
    >
      <div className={`relative flex items-start justify-between rounded-t-[2rem] px-6 py-5 ${toneBg}`}>
        <div className={`flex items-center gap-3 ${image ? 'min-h-[4.5rem] pr-28' : ''}`}>
          {!image && <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white">{icon}</div>}
          <div>
            <h3 className="text-2xl font-extrabold leading-tight">{title}</h3>
            {subtitle && <p className="mt-0.5 text-sm text-slate-700">{subtitle}</p>}
          </div>
        </div>
        {image && <img src={image} alt="" className="pointer-events-none absolute -top-8 right-12 w-36" />}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="relative rounded-xl p-2 hover:bg-white/60"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </div>
  </div>
  );
};

export const ModalActions: React.FC<{
  onCancel: () => void;
  submitLabel: string;
  submitting: boolean;
  disabled?: boolean;
  tone?: 'emerald' | 'rose' | 'amber' | 'sky';
  icon?: React.ReactNode;
}> = ({ onCancel, submitLabel, submitting, disabled, tone = 'emerald', icon }) => {
  const tones = {
    emerald: 'bg-indigo-600 text-white hover:bg-indigo-500',
    rose: 'bg-coral-600 text-white hover:bg-coral-500',
    amber: 'bg-mango-400 text-indigo-950 hover:bg-mango-300',
    sky: 'bg-indigo-600 text-white hover:bg-indigo-500',
  };
  return (
    <div className="flex items-center justify-end gap-2.5 pt-2">
      <button
        type="button"
        onClick={onCancel}
        className="btn btn-quiet"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={submitting || disabled}
        className={`btn shadow-key ${tones[tone]}`}
      >
        {icon}
        <span>{submitting ? 'Firmando en MetaMask...' : submitLabel}</span>
      </button>
    </div>
  );
};
