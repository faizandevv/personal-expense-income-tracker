export type UserRole = "super_admin" | "user";
export type AccountType = "cash" | "bank" | "wallet" | "card";
export type CategoryType = "income" | "expense";
export type TransactionType = "income" | "expense" | "transfer";
export type TransactionScope = "personal" | "business";

export interface UserDTO {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  currency: string;
  createdAt: string;
}

export interface AdminUserDTO extends UserDTO {
  accountCount: number;
  transactionCount: number;
}

export interface AccountDTO {
  _id: string;
  userId: string;
  name: string;
  type: AccountType;
  openingBalance: number;
  currentBalance: number;
  createdAt: string;
}

export interface CategoryDTO {
  _id: string;
  userId: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  monthlyBudget?: number | null;
}

export interface PopulatedRef {
  _id: string;
  name: string;
  color?: string;
  icon?: string;
  type?: string;
}

export interface TransactionDTO {
  _id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  categoryId?: PopulatedRef | string | null;
  accountId: PopulatedRef | string;
  toAccountId?: PopulatedRef | string | null;
  scope: TransactionScope;
  date: string;
  note: string;
  isRecurring: boolean;
  createdAt: string;
}

export interface MonthlySummaryItem {
  month: number; // 1-12
  label: string;
  income: number;
  expense: number;
  netSavings: number;
  savingsRate: number;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  total: number;
  monthlyBudget?: number | null;
  percentage: number;
}

export interface AnalyticsResponse {
  year: number;
  month: number;
  kpis: {
    totalIncome: number;
    totalExpense: number;
    netSavings: number;
    totalBalance: number;
  };
  monthlyTrend: MonthlySummaryItem[];
  categoryBreakdown: CategoryBreakdownItem[];
  budgetProgress: CategoryBreakdownItem[];
  scopeBreakdown: {
    personal: { income: number; expense: number };
    business: { income: number; expense: number };
  };
}
