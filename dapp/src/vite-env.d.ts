/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CONTRACT_ADDRESS?: string;
  readonly VITE_START_BLOCK?: string;
  readonly VITE_KUBO_RPC_URL?: string;
  readonly VITE_IPFS_GATEWAY_URL?: string;
}
