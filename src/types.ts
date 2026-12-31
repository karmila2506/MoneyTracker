export enum TransactionType {
  INCOME = 'income',
  EXPENSE = 'expense',
  SAVING_DEPOSIT = 'saving_deposit',
  SAVING_WITHDRAW = 'saving_withdraw',
}

export enum DebtType {
  PAYABLE = 'payable', // Hutang saya
  RECEIVABLE = 'receivable', // Piutang (uang dipinjam orang lain)
}

export enum DebtStatus {
  UNPAID = 'unpaid',
  PARTIAL = 'partial',
  PAID = 'paid',
}

export type AllowancePeriod = 'weekly' | 'biweekly' | 'monthly';

export type NavTab =
  | 'dashboard'
  | 'income'
  | 'expense'
  | 'budget'
  | 'kkn'
  | 'debts'
  | 'history'
  | 'reports'
  | 'settings';

export const DEFAULT_INCOME_CATEGORIES: string[] = [
  'Uang jajan dari orang tua',
  'Hadiah',
  'Pendapatan usaha',
  'Pemasukan lainnya',
];

export const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  'Makan siang',
  'Jajan',
  'Skincare',
  'Sabun dan perlengkapan mandi',
  'Transportasi dan bensin',
  'Kas mahasiswa',
  'Kebutuhan kuliah',
  'Kebutuhan KKN',
  'Hiburan',
  'Lainnya',
];

export const PAYMENT_METHODS: string[] = [
  'Tunai',
  'QRIS / E-Wallet',
  'Transfer Bank',
  'Kartu Debit',
];

export const ALLOWANCE_PERIOD_LABELS: Record<AllowancePeriod, string> = {
  weekly: 'Setiap minggu',
  biweekly: 'Setiap 2 minggu',
  monthly: 'Setiap bulan',
};

export const ALLOWANCE_PERIOD_DAYS: Record<AllowancePeriod, number> = {
  weekly: 7,
  biweekly: 14,
  monthly: 30,
};

// Boundary constants synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  MAX_ID_LEN: 128,
  MAX_DISPLAY_NAME_LEN: 80,
  MAX_PERSON_NAME_LEN: 80,
  MAX_TITLE_LEN: 120,
  MAX_CATEGORY_LEN: 60,
  MAX_PAYMENT_METHOD_LEN: 40,
  MAX_NOTE_LEN: 500,
  MAX_GOAL_NOTE_LEN: 200,
  MAX_CATEGORIES: 50,
  MAX_AMOUNT: 1_000_000_000_000,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
};

export interface UserProfile {
  ownerId: string;
  displayName: string;
  currency: 'IDR';
  allowanceAmount: number;
  allowancePeriod: AllowancePeriod;
  lastAllowanceDate: string; // YYYY-MM-DD or ''
  kknTarget: number;
  incomeCategories: string[];
  expenseCategories: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  amount: number;
  paymentMethod: string;
  note: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BudgetRecord {
  id: string;
  ownerId: string;
  category: string;
  limit: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DebtRecord {
  id: string;
  ownerId: string;
  type: DebtType;
  personName: string;
  title: string;
  amount: number;
  paidAmount: number;
  date: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD or ''
  status: DebtStatus;
  note: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DebtFormInput {
  type: DebtType;
  personName: string;
  title: string;
  amount: number;
  paidAmount: number;
  date: string;
  dueDate: string;
  note: string;
}

export interface SavingsGoalRecord {
  id: string;
  ownerId: string;
  name: string;
  target: number;
  note: string;
  createdAtMs: number;
  updatedAtMs: number;
  /** True only for unsaved legacy categories inferred from old transactions */
  isLegacy?: boolean;
}

export interface SavingsGoalFormInput {
  name: string;
  target: number;
  note: string;
}

export interface SavingsGoalSummary extends SavingsGoalRecord {
  savedAmount: number;
  shortfall: number;
  percent: number;
  transactionCount: number;
}

export interface TransactionWithBalance extends TransactionRecord {
  balanceAfterTotal: number;
  balanceAfterMain: number;
  balanceAfterKkn: number;
}

export interface BudgetSummaryItem {
  id: string;
  category: string;
  limit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: 'safe' | 'warning' | 'exceeded';
}

export interface TransactionFormInput {
  type: TransactionType;
  date: string;
  title: string;
  category: string;
  amount: number;
  paymentMethod: string;
  note: string;
}
