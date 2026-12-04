
// Standard system keys for logic preservation
export enum SystemAccountType {
  OWN_EXPENSE = 'OWN_EXPENSE',
  OWED_TO_NXQ = 'OWED_TO_NXQ',     // owe Monkey (used in Ducky's & Joint ledgers)
  OWED_BY_NXQ = 'OWED_BY_NXQ',     // Monkey owes
  OWED_TO_QWK = 'OWED_TO_QWK',     // owe Ducky (used in Monkey's ledger)
  OWED_BY_QWK = 'OWED_BY_QWK',     // Ducky owes
  OWED_TO_NXQWK = 'OWED_TO_NXQWK', // owe Joint fund
  OWED_BY_NXQWK = 'OWED_BY_NXQWK', // Joint fund owes
}

export enum Ledger {
  PERSONAL = 'QWK',   // Ducky (Wee Kiat)
  WIFE = 'NXQ',       // Monkey (wife)
  JOINT = 'NXQWK',    // Joint
}

export interface Transaction {
  id: string;
  date: string;
  amount: number;
  spending_category: string;
  sub_category: string;
  account_type: string;
  remarks: string;
}

export interface Balances {
  totalSpent: number;
  netNXQ: number;
  netNXQWK: number;
}

export interface MonthlyData {
  sortKey: string;   // 'YYYY-MM' for sorting/filtering
  month: string;     // display label e.g. 'Aug 2026'
  amount: number;
}

export type EnvelopeType = 'monthly_reset' | 'sinking_fund';

/**
 * Month-end sweep role (optional):
 *  - 'source'    monthly envelope whose leftover (limit − spent) is swept out each month
 *  - 'target'    sinking fund that receives the NET leftover of all sources when positive
 *  - 'shortfall' sinking fund that pays when the sources' NET is negative (overspent)
 */
export type SweepRole = 'source' | 'target' | 'shortfall';

export interface Envelope {
  id: string;
  ledger: string;
  name: string;
  type: EnvelopeType;
  monthly_amount: number;  // monthly limit (reset) or monthly contribution (sinking)
  balance: number;         // accumulated balance — sinking funds only; user-set (source of truth)
  color: string | null;
  sort_order: number;
  active: boolean;
  sweep_role?: SweepRole | null;
}

export type CategoryMap = Record<string, string[]>;

export interface AccountConfig {
  label: string;
  color: string;
  description: string;
}

export interface WorkspaceSettings {
  categories: CategoryMap;
  accountConfigs: Record<string, AccountConfig>;
  defaultAccountType: string;
  defaultCategory: string;
  defaultSubCategories: Record<string, string>;
  monthlyBudget?: number;
  categoryBudgets?: Record<string, number>;
  budgetsMigrated?: boolean;   // set true once old categoryBudgets are copied into envelopes
  categoryOrder?: string[];    // explicit category order — jsonb doesn't preserve object key order
  accountOrder?: string[];     // same, for account labels
}

export type AppTab = 'add' | 'history' | 'analytics' | 'settings';

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}
