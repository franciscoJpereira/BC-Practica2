import React, { useState } from 'react';
import { UploadCloud, FileCheck2, ExternalLink, Copy, Check, Loader2 } from 'lucide-react';
import { uploadFileToIPFS, getIpfsGatewayUrl } from '../services/ipfsService';
import { IpfsUploadResult } from '../types/payment';

interface IPFSManagerProps {
  label: string;
  helperText?: string;
  currentCid: string;
  onCidGenerated: (cid: string, result?: IpfsUploadResult) => void;
  accentColor?: 'emerald' | 'sky';
}

export const IPFSManager: React.FC<IPFSManagerProps> = ({
  label,
  helperText = 'El documento queda guardado en IPFS.',
  currentCid,
  onCidGenerated,
  accentColor = 'emerald',
}) => {
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadMeta, setUploadMeta] = useState<IpfsUploadResult | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Sin vaciarlo, el navegador no avisa al volver a elegir el mismo archivo
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setErrorMsg(null);
    try {
      const result = await uploadFileToIPFS(file);
      setUploadMeta(result);
      onCidGenerated(result.cid, result);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al subir archivo a IPFS');
    } finally {
      setUploading(false);
    }
  };

  const handleCopyCid = () => {
    if (!currentCid) return;
    navigator.clipboard.writeText(currentCid);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const borderAccent =
    accentColor === 'emerald'
      ? 'hover:border-indigo-400 focus-within:border-indigo-500'
      : 'hover:border-emerald-500 focus-within:border-emerald-500';

  return (
    <div className="space-y-2.5">
      <div className="field-label">{label}</div>

      {/* Selector de archivo hacia IPFS Kubo */}
      <div
        className={`relative rounded-2xl border-2 border-dashed p-4 transition-colors ${
          currentCid ? 'border-emerald-400 bg-emerald-50' : 'border-slate-300 bg-white'
        } ${borderAccent}`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                currentCid ? 'bg-emerald-600 text-white' : accentColor === 'emerald' ? 'bg-indigo-100 text-indigo-600' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {uploading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : currentCid ? (
                <FileCheck2 className="h-5 w-5" />
              ) : (
                <UploadCloud className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">
                {uploading
                  ? 'Guardando el archivo en IPFS...'
                  : uploadMeta && currentCid
                  ? `${uploadMeta.name} (${(uploadMeta.size / 1024).toFixed(1)} KB)`
                  : 'PDF, Markdown, ZIP o JSON'}
              </p>
              <p className="text-xs text-slate-600">{helperText}</p>
            </div>
          </div>

          <label
            className={`btn shrink-0 cursor-pointer focus-within:ring-4 focus-within:ring-mango-400 ${
              accentColor === 'emerald'
                ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                : 'bg-emerald-200 text-emerald-900 hover:bg-emerald-300'
            }`}
          >
            <span>{uploading ? 'Subiendo...' : 'Elegir archivo'}</span>
            <input
              type="file"
              onChange={handleFileChange}
              disabled={uploading}
              className="sr-only"
            />
          </label>
        </div>

        {/* Input manual o resultado automático del CID */}
        <div className="mt-3 flex items-center gap-2">
          <input
            type="text"
            value={currentCid}
            onChange={(e) => onCidGenerated(e.target.value)}
            placeholder="O pega el CID de un archivo que ya esté en IPFS"
            aria-label="CID de IPFS"
            className="field !py-2 font-mono !text-xs placeholder:font-sans"
          />
          {currentCid && (
            <>
              <button
                type="button"
                onClick={handleCopyCid}
                className="rounded-xl border border-slate-300 bg-white p-2.5 text-slate-700 hover:bg-slate-100"
                title="Copiar CID"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <a
                href={getIpfsGatewayUrl(currentCid)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-slate-100"
                title="Abrir en Gateway Local http://127.0.0.1:8080/ipfs/"
              >
                <span>Abrir</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </>
          )}
        </div>

        {errorMsg && <p className="mt-1.5 text-sm text-coral-600">{errorMsg}</p>}
      </div>
    </div>
  );
};
