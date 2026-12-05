export type UserRole = 'client' | 'provider';

export type ActivityEventType =
  | 'MILESTONE_STARTED'
  | 'PROGRESS_UPDATE'
  | 'DELIVERABLE_SUBMITTED'
  | 'DISPUTE_NOTE';

export interface PaymentRecord {
  id: string; // uint256 string (full or hex/decimal)
  shortId: string;
  beneficiary: string;
  debtor: string;
  amountWei: string;
  amountEth: string;
  payedWei: string;
  payedEth: string;
  dueTime: number; // Unix timestamp in seconds
  approved: boolean;
  claimed: boolean;
  agreementCID: string;
  deliverableCID: string;
  tokenURI: string;
  parentPaymentId?: string;
}

export interface IpfsLogEntry {
  cid: string;
  prevCid?: string;
  paymentId: string;
  type: ActivityEventType;
  author: string;
  role: UserRole;
  message: string;
  cidAttachment?: string;
  txHash?: string;
  timestamp: number;
  persistedOnIpfs?: boolean;
}

export interface IpfsUploadResult {
  cid: string;
  size: number;
  name: string;
  gatewayUrl: string;
  timestamp: number;
}
