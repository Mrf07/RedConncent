export type Role = 'karyawan' | 'bod' | 'finance' | 'admin';

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  bodOrder: number | null;
  position?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  createdAt: string;
}

export interface CashAdvanceRequest {
  id: string;
  requestCode: string | null;
  userId: string;
  userName?: string | null;
  userEmail?: string | null;
  userPosition?: string | null;
  userBankName?: string | null;
  userBankAccountNumber?: string | null;
  userBankAccountName?: string | null;
  title: string;
  amount: string | number;
  category: string;
  client: string | null;
  description: string;
  status: 'pending' | 'ditolak' | 'lolos_finance' | 'diproses' | 'selesai';
  pdfUrl: string | null;
  approvalsSummary?: { bodOrder: number; decision: 'pending' | 'approved' | 'rejected'; bodName?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Persetujuan {
  id: string;
  requestId: string;
  bodUserId: string;
  decision: 'pending' | 'approved' | 'rejected';
  decidedAt: string | null;
}

export interface FinanceAction {
  id: string;
  requestId: string;
  financeUserId: string;
  status: 'pending' | 'proses' | 'ditolak';
  notes: string | null;
  processedAt: string;
}
