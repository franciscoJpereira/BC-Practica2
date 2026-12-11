import React, { useEffect, useState } from 'react';
import {
  HardDrive,
  MessageSquarePlus,
  ExternalLink,
  Flag,
  Activity,
  AlertTriangle,
  Database,
  FileCheck2,
  Download,
  Link2,
  ShieldCheck,
} from 'lucide-react';
import { ActivityEventType, IpfsLogEntry, PaymentRecord, UserRole } from '../types/payment';
import { ipfsLogService } from '../services/ipfsLogService';
import { getIpfsGatewayUrl } from '../services/ipfsService';
import { formatShortId } from '../utils/paymentRules';

interface IpfsActivityTimelineProps {
  account: string;
  role: UserRole;
  payments: PaymentRecord[];
  selectedPaymentId: string;
  onSelectPaymentId: (id: string) => void;
}

export const IpfsActivityTimeline: React.FC<IpfsActivityTimelineProps> = ({
  account,
  role,
  payments,
  selectedPaymentId,
  onSelectPaymentId,
}) => {
  const [entries, setEntries] = useState<IpfsLogEntry[]>([]);
  const [mfsPath, setMfsPath] = useState<string>(ipfsLogService.getMfsPath());
  const [indexCid, setIndexCid] = useState<string>(ipfsLogService.getIndexCid());
  const [kuboConnected, setKuboConnected] = useState<boolean>(ipfsLogService.isKuboConnected());
  const [eventType, setEventType] = useState<ActivityEventType>('PROGRESS_UPDATE');
  const [paymentIdInput, setPaymentIdInput] = useState<string>(
    selectedPaymentId !== 'ALL' ? selectedPaymentId : payments[0]?.id || '1001'
  );
  const [message, setMessage] = useState<string>('');
  const [cidAttachment, setCidAttachment] = useState<string>('');
  const [publishing, setPublishing] = useState<boolean>(false);

  const [importCidInput, setImportCidInput] = useState<string>('');
  const [importing, setImporting] = useState<boolean>(false);
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    ipfsLogService.init().then((info) => {
      setMfsPath(info.mfsPath);
      setIndexCid(info.indexCid);
      setKuboConnected(info.kuboConnected);
    });
    const unsubscribe = ipfsLogService.subscribe((allEntries) => {
      setEntries(allEntries);
      setIndexCid(ipfsLogService.getIndexCid());
      setKuboConnected(ipfsLogService.isKuboConnected());
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (selectedPaymentId !== 'ALL') {
      setPaymentIdInput(selectedPaymentId);
    }
  }, [selectedPaymentId]);

  const filteredEntries =
    selectedPaymentId === 'ALL'
      ? entries
      : entries.filter((e) => e.paymentId === selectedPaymentId);

  const headCid = ipfsLogService.getHeadCid();
  const shareableCid = indexCid || headCid;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    setPublishing(true);
    try {
      await ipfsLogService.addEvent({
        paymentId: paymentIdInput || '1001',
        type: eventType,
        author: account || '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
        role,
        message: message.trim(),
        cidAttachment: cidAttachment.trim() || undefined,
      });
      setMessage('');
      setCidAttachment('');
      setIndexCid(ipfsLogService.getIndexCid());
      setKuboConnected(ipfsLogService.isKuboConnected());
    } finally {
      setPublishing(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importCidInput.trim()) return;

    setImporting(true);
    setImportFeedback(null);
    try {
      const result = await ipfsLogService.importByCid(importCidInput);
      setImportFeedback({
        kind: 'success',
        text:
          result.importedCount > 0
            ? `Importadas ${result.importedCount} entrada(s) desde IPFS.`
            : 'CID resuelto; todas las entradas ya estaban presentes.',
      });
      setImportCidInput('');
      setIndexCid(ipfsLogService.getIndexCid());
      setKuboConnected(ipfsLogService.isKuboConnected());
    } catch (err: any) {
      setImportFeedback({
        kind: 'error',
        text: err?.message || 'No se pudo importar el CID especificado.',
      });
    } finally {
      setImporting(false);
    }
  };

  const getBadgeConfig = (type: ActivityEventType) => {
    switch (type) {
      case 'MILESTONE_STARTED':
        return {
          label: 'Hito iniciado',
          classes: 'bg-indigo-100 text-indigo-700',
          icon: <Flag className="h-3 w-3" />,
        };
      case 'PROGRESS_UPDATE':
        return {
          label: 'Avance',
          classes: 'bg-slate-200 text-slate-800',
          icon: <Activity className="h-3 w-3" />,
        };
      case 'DELIVERABLE_SUBMITTED':
        return {
          label: 'Entrega',
          classes: 'bg-emerald-100 text-emerald-800',
          icon: <FileCheck2 className="h-3 w-3" />,
        };
      case 'GUARANTOR_DESIGNATED':
        return {
          label: 'Garante elegido',
          classes: 'bg-mango-200 text-mango-900',
          icon: <ShieldCheck className="h-3 w-3" />,
        };
      case 'DISPUTE_NOTE':
        return {
          label: 'Disputa',
          classes: 'bg-coral-100 text-coral-600',
          icon: <AlertTriangle className="h-3 w-3" />,
        };
    }
  };

  return (
    <aside className="panel flex flex-col overflow-hidden">
      <div className="p-5 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  kuboConnected ? 'bg-emerald-500' : 'bg-mango-400'
                }`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  kuboConnected ? 'bg-emerald-500' : 'bg-mango-400'
                }`}
              />
            </span>
            <h2 className="text-2xl font-extrabold">Actividad</h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <HardDrive className={`h-4 w-4 ${kuboConnected ? 'text-emerald-600' : 'text-mango-600'}`} />
            {kuboConnected ? 'Guardado en IPFS' : 'Guardado local'}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-sm text-slate-600">Mostrar</span>
          <select
            aria-label="Pago que se muestra"
            value={selectedPaymentId}
            onChange={(e) => onSelectPaymentId(e.target.value)}
            className="field min-w-0 flex-1 !px-3 !py-2"
          >
            <option value="ALL">Todos los pagos ({entries.length})</option>
            {payments.map((p) => (
              <option key={p.id} value={p.id}>
                Pago {p.shortId} ({p.amountEth} ETH)
              </option>
            ))}
          </select>
        </div>
      </div>

      <form onSubmit={handlePublish} className="space-y-2.5 bg-slate-100 p-5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs font-semibold text-slate-700">
              Tipo de nota
            </label>
            <select
              aria-label="Tipo de nota"
              value={eventType}
              onChange={(e) => setEventType(e.target.value as ActivityEventType)}
              className="field mt-1 !px-2.5 !py-2"
            >
              <option value="MILESTONE_STARTED">Hito iniciado</option>
              <option value="PROGRESS_UPDATE">Avance</option>
              <option value="DELIVERABLE_SUBMITTED">Entrega</option>
              <option value="DISPUTE_NOTE">Disputa</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">
              Sobre el pago
            </label>
            <select
              aria-label="Pago asociado"
              value={paymentIdInput}
              onChange={(e) => setPaymentIdInput(e.target.value)}
              className="field mt-1 !px-2.5 !py-2"
            >
              {payments.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortId} ({p.amountEth} ETH)
                </option>
              ))}
            </select>
          </div>
        </div>

        <textarea
          rows={2}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Cuenta cómo va el trabajo"
          aria-label="Texto de la nota"
          className="field"
        />

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={cidAttachment}
            onChange={(e) => setCidAttachment(e.target.value)}
            placeholder="CID adjunto (opcional)"
            aria-label="CID adjunto"
            className="field min-w-0"
          />
          <button
            type="submit"
            disabled={publishing || !message.trim()}
            className="btn btn-primary shrink-0"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>Publicar</span>
          </button>
        </div>
      </form>

      <div className="max-h-[620px] flex-1 divide-y divide-slate-200 overflow-y-auto px-5 empty:hidden">
        {filteredEntries.map((entry) => {
          const badge = getBadgeConfig(entry.type);
          return (
            <div
              key={entry.cid}
              className="py-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${badge.classes}`}
                  >
                    {badge.icon}
                    {badge.label}
                  </span>
                  {entry.persistedOnIpfs === false && (
                    <span className="text-xs text-slate-500">
                      Local
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-600" title={entry.paymentId}>
                  Pago {formatShortId(entry.paymentId)}
                </span>
              </div>

              <p className="mt-2 break-words text-sm leading-relaxed text-slate-900">{entry.message}</p>

              {entry.cidAttachment && (
                <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2">
                  <span className="truncate font-mono text-xs text-slate-600">
                    ipfs://{entry.cidAttachment}
                  </span>
                  <a
                    href={getIpfsGatewayUrl(entry.cidAttachment)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 inline-flex shrink-0 items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
                  >
                    <span>Abrir</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              )}

              {entry.txHash && (
                <div className="mt-1.5 truncate font-mono text-xs text-slate-600" title={entry.txHash}>
                  Tx: {entry.txHash.slice(0, 10)}…{entry.txHash.slice(-8)}
                </div>
              )}

              <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                <span>
                  {entry.role === 'client' ? 'Cliente' : entry.role === 'guarantor' ? 'Garante' : 'Proveedor'}:{' '}
                  {entry.author.slice(0, 6)}…{entry.author.slice(-4)}
                </span>
                <span>{new Date(entry.timestamp).toLocaleTimeString('es-ES')}</span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 font-mono text-xs text-slate-500">
                <span className="truncate" title={entry.cid}>
                  CID: {entry.cid}
                </span>
                <a
                  href={getIpfsGatewayUrl(entry.cid)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-indigo-700 hover:underline"
                >
                  <span>JSON</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      <details className="border-t border-slate-200 px-5 py-3.5 text-sm">
        <summary className="cursor-pointer rounded font-semibold text-slate-600 hover:text-slate-900">Datos técnicos e importación</summary>
        <div
          className="mt-2 flex items-center justify-between gap-2 font-mono text-xs text-slate-600"
          title={mfsPath}
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <Database className="h-3 w-3 shrink-0 text-emerald-600" />
            <span className="truncate">{mfsPath}</span>
          </div>
          {shareableCid && (
            <a
              href={getIpfsGatewayUrl(shareableCid)}
              target="_blank"
              rel="noopener noreferrer"
              title={`Abrir ${indexCid ? 'Index' : 'Head'} CID en Gateway IPFS: ${shareableCid}`}
              className="inline-flex shrink-0 items-center gap-1 text-indigo-700 hover:underline"
            >
              <span>{indexCid ? 'Index' : 'Head'}</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
        </div>

        {shareableCid && (
          <div
            className="mt-1.5 flex items-center gap-1.5 truncate font-mono text-xs text-slate-600"
            title={shareableCid}
          >
            <Link2 className="h-2.5 w-2.5 shrink-0 text-slate-500" />
            <span className="truncate">
              {indexCid ? 'Index CID:' : 'Head CID:'} {shareableCid}
            </span>
          </div>
        )}

        <form onSubmit={handleImport} className="mt-2.5 flex items-center gap-1.5">
          <input
            type="text"
            value={importCidInput}
            onChange={(e) => setImportCidInput(e.target.value)}
            placeholder="CID de otro registro"
            aria-label="CID del registro a importar"
            className="field min-w-0 !px-3 !py-2 !text-xs"
          />
          <button
            type="submit"
            disabled={importing || !importCidInput.trim()}
            className="btn btn-quiet shrink-0 !px-3 !py-2 !text-xs"
          >
            <Download className="h-3 w-3 text-emerald-600" />
            <span>{importing ? '...' : 'Importar'}</span>
          </button>
        </form>

        {importFeedback && (
          <p
            className={`mt-1.5 text-xs ${
              importFeedback.kind === 'success' ? 'text-emerald-600' : 'text-coral-600'
            }`}
          >
            {importFeedback.text}
          </p>
        )}
      </details>
    </aside>
  );
};
