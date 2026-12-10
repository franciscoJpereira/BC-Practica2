import { create } from 'kubo-rpc-client';
import { IpfsUploadResult } from '../types/payment';

/**
 * Dirección de la API de Kubo.
 * - En desarrollo (npm run dev) se usa el proxy de Vite en /kubo: el navegador habla con
 *   el mismo servidor de la app y no hace falta configurar CORS en Kubo.
 * - Se puede fijar otra con VITE_KUBO_RPC_URL en un .env.local.
 */
export const KUBO_RPC_URL: string =
  import.meta.env.VITE_KUBO_RPC_URL ||
  (import.meta.env.DEV && typeof window !== 'undefined' ? `${window.location.origin}/kubo` : 'http://127.0.0.1:5001');
export const IPFS_GATEWAY_BASE: string = import.meta.env.VITE_IPFS_GATEWAY_URL || 'http://127.0.0.1:8080/ipfs';

/**
 * Crea un cliente Kubo RPC apuntando al nodo local de IPFS (127.0.0.1:5001)
 */
export function getKuboClient() {
  return create({ url: `${KUBO_RPC_URL}/api/v0` });
}

/**
 * Construye la URL hacia el Gateway HTTP local de Kubo
 */
export function getIpfsGatewayUrl(cidOrUri: string): string {
  if (!cidOrUri) return '';
  const cleanCid = cidOrUri.replace(/^ipfs:\/\//, '').trim();
  return `${IPFS_GATEWAY_BASE}/${cleanCid}`;
}

/**
 * Verifica el estado de conexión con el demonio local de IPFS (Kubo en 127.0.0.1:5001)
 */
export async function checkKuboStatus(): Promise<{
  online: boolean;
  peerId?: string;
  agentVersion?: string;
}> {
  try {
    const response = await fetch(`${KUBO_RPC_URL}/api/v0/id`, {
      method: 'POST',
    });
    if (!response.ok) return { online: false };
    const data = await response.json();
    return {
      online: true,
      peerId: data.ID,
      agentVersion: data.AgentVersion,
    };
  } catch {
    return { online: false };
  }
}

/**
 * Sube un archivo a la instancia local de IPFS (Kubo API 127.0.0.1:5001)
 * y lo registra en MFS (Mutable File System) para que sea visible en IPFS Desktop.
 */
export async function uploadFileToIPFS(file: File): Promise<IpfsUploadResult> {
  try {
    const client = getKuboClient();
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    const added = await client.add(
      {
        path: file.name,
        content: uint8Array,
      },
      { pin: true }
    );

    const cidStr = added.cid.toString();

    // Copiar al MFS de Kubo para inspección directa en WebUI (127.0.0.1:5001/webui)
    try {
      const safeName = `/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      await client.files.cp(`/ipfs/${cidStr}`, safeName);
    } catch (mfsErr) {
      console.warn('Archivo anclado en IPFS, aviso MFS cp:', mfsErr);
    }

    return {
      cid: cidStr,
      size: file.size,
      name: file.name,
      gatewayUrl: getIpfsGatewayUrl(cidStr),
      timestamp: Date.now(),
    };
  } catch (rpcError) {
    // Sin respaldo: un CID inventado quedaría grabado en el contrato y nunca se podría abrir.
    console.warn('No se pudo subir el archivo a Kubo:', rpcError);
    const detail = rpcError instanceof Error ? rpcError.message : String(rpcError);
    throw new Error(
      `No se pudo conectar con IPFS en ${KUBO_RPC_URL}. Comprueba que Kubo está en marcha (http://127.0.0.1:5001/webui) y vuelve a subir el archivo. Detalle: ${detail}`
    );
  }
}
