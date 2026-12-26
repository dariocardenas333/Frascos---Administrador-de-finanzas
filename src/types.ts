export type JarIconId =
  | 'home'
  | 'bike'
  | 'piggy-bank'
  | 'graduation-cap'
  | 'gamepad-2'
  | 'target'
  | 'briefcase'
  | 'heart'
  | 'plane'
  | 'shopping-bag'
  | 'laptop'
  | 'gift'
  | 'coins'
  | 'coffee'
  | 'dumbbell'
  | 'car'
  | 'shield'
  | 'wrench'
  | 'book-open'
  | 'wallet';

export interface JarSubcategory {
  id: string;
  name: string;
  percentage: number;
}

export interface Jar {
  id: string;
  name: string;
  icon: JarIconId;
  color: string;
  percentage: number;
  balance: number;
  createdAt: number;
  order: number;
  subcategories?: JarSubcategory[];
}

export type TransactionType = 'income' | 'expense' | 'transfer' | 'initial';

export interface IncomeAllocation {
  jarId: string;
  jarName: string;
  percentage: number;
  amount: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  createdAt: number;
  description: string;
  category?: string;
  allocations?: IncomeAllocation[];
  jarId?: string;
  jarName?: string;
  fromJarId?: string;
  fromJarName?: string;
  toJarId?: string;
  toJarName?: string;
}

export type AppTab = 'home' | 'history' | 'stats' | 'settings';

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: string;
  jars: Jar[];
  transactions: Transaction[];
}
