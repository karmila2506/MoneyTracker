import {
  BudgetRecord,
  BudgetSummaryItem,
  SavingsGoalRecord,
  SavingsGoalSummary,
  TransactionRecord,
  TransactionType,
  TransactionWithBalance,
} from '../types';
import { formatDateShortID, formatMonthLabelID, getCurrentMonthKey } from './format';

export interface FinancialSummary {
  totalIncome: number;
  totalExpense: number;
  /** Saldo keseluruhan: Total Pemasukan - Total Pengeluaran */
  totalBalance: number;
  /** Total tabungan KKN bersih (Setor - Tarik) */
  kknBalance: number;
  /** Saldo utama siap pakai (Total Saldo - Tabungan KKN) */
  mainBalance: number;
  monthIncome: number;
  monthExpense: number;
  monthSavingDeposit: number;
  totalBudgetLimit: number;
  totalBudgetSpent: number;
  remainingBudget: number;
}

export function sortChronologicalAsc(transactions: TransactionRecord[]): TransactionRecord[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
    return a.id.localeCompare(b.id);
  });
}

export function sortChronologicalDesc(transactions: TransactionRecord[]): TransactionRecord[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.createdAtMs !== b.createdAtMs) return b.createdAtMs - a.createdAtMs;
    return b.id.localeCompare(a.id);
  });
}

export function computeTransactionsWithBalance(
  transactions: TransactionRecord[]
): TransactionWithBalance[] {
  const asc = sortChronologicalAsc(transactions);
  let totalRunning = 0;
  let kknRunning = 0;

  const computed: TransactionWithBalance[] = asc.map((tx) => {
    if (tx.type === TransactionType.INCOME) {
      totalRunning += tx.amount;
    } else if (tx.type === TransactionType.EXPENSE) {
      totalRunning -= tx.amount;
    } else if (tx.type === TransactionType.SAVING_DEPOSIT) {
      // Internal transfer: totalBalance unchanged, moves from Main -> KKN
      kknRunning += tx.amount;
    } else if (tx.type === TransactionType.SAVING_WITHDRAW) {
      // Internal transfer: totalBalance unchanged, moves from KKN -> Main
      kknRunning -= tx.amount;
    }

    return {
      ...tx,
      balanceAfterTotal: totalRunning,
      balanceAfterKkn: kknRunning,
      balanceAfterMain: totalRunning - kknRunning,
    };
  });

  // Return newest first for display while preserving exact running balances
  return computed.reverse();
}

export function computeFinancialSummary(
  transactions: TransactionRecord[],
  budgets: BudgetRecord[],
  monthKey: string = getCurrentMonthKey()
): FinancialSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  let kknDeposit = 0;
  let kknWithdraw = 0;
  let monthIncome = 0;
  let monthExpense = 0;
  let monthSavingDeposit = 0;

  const monthExpenseByCategory = new Map<string, number>();

  for (const tx of transactions) {
    const inMonth = tx.date.startsWith(monthKey);
    if (tx.type === TransactionType.INCOME) {
      totalIncome += tx.amount;
      if (inMonth) monthIncome += tx.amount;
    } else if (tx.type === TransactionType.EXPENSE) {
      totalExpense += tx.amount;
      if (inMonth) {
        monthExpense += tx.amount;
        monthExpenseByCategory.set(
          tx.category,
          (monthExpenseByCategory.get(tx.category) ?? 0) + tx.amount
        );
      }
    } else if (tx.type === TransactionType.SAVING_DEPOSIT) {
      kknDeposit += tx.amount;
      if (inMonth) monthSavingDeposit += tx.amount;
    } else if (tx.type === TransactionType.SAVING_WITHDRAW) {
      kknWithdraw += tx.amount;
    }
  }

  const totalBalance = totalIncome - totalExpense;
  const kknBalance = kknDeposit - kknWithdraw;
  const mainBalance = totalBalance - kknBalance;

  let totalBudgetLimit = 0;
  let totalBudgetSpent = 0;
  for (const b of budgets) {
    if (b.limit > 0) {
      totalBudgetLimit += b.limit;
      totalBudgetSpent += monthExpenseByCategory.get(b.category) ?? 0;
    }
  }
  const remainingBudget = totalBudgetLimit - totalBudgetSpent;

  return {
    totalIncome,
    totalExpense,
    totalBalance,
    kknBalance,
    mainBalance,
    monthIncome,
    monthExpense,
    monthSavingDeposit,
    totalBudgetLimit,
    totalBudgetSpent,
    remainingBudget,
  };
}

export function computeBudgetSummaries(
  transactions: TransactionRecord[],
  budgets: BudgetRecord[],
  expenseCategories: string[],
  monthKey: string = getCurrentMonthKey()
): BudgetSummaryItem[] {
  const spentMap = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === TransactionType.EXPENSE && tx.date.startsWith(monthKey)) {
      spentMap.set(tx.category, (spentMap.get(tx.category) ?? 0) + tx.amount);
    }
  }

  const budgetMap = new Map<string, BudgetRecord>();
  for (const b of budgets) {
    budgetMap.set(b.category, b);
  }

  const allCategories = Array.from(
    new Set([...expenseCategories, ...budgets.map((b) => b.category)])
  );

  return allCategories.map((category) => {
    const existing = budgetMap.get(category);
    const limit = existing?.limit ?? 0;
    const spent = spentMap.get(category) ?? 0;
    const remaining = limit - spent;
    const percentUsed = limit > 0 ? Math.round((spent / limit) * 100) : 0;

    let status: 'safe' | 'warning' | 'exceeded' = 'safe';
    if (limit > 0 && spent > limit) {
      status = 'exceeded';
    } else if (limit > 0 && percentUsed >= 80) {
      status = 'warning';
    }

    return {
      id: existing?.id ?? '',
      category,
      limit,
      spent,
      remaining,
      percentUsed,
      status,
    };
  });
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  percentage: number;
  count: number;
}

export function computeCategoryBreakdown(
  transactions: TransactionRecord[],
  type: TransactionType,
  monthKey?: string
): CategoryBreakdownItem[] {
  const map = new Map<string, { amount: number; count: number }>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    if (monthKey && !tx.date.startsWith(monthKey)) continue;
    const cur = map.get(tx.category) ?? { amount: 0, count: 0 };
    cur.amount += tx.amount;
    cur.count += 1;
    map.set(tx.category, cur);
    grandTotal += tx.amount;
  }

  return Array.from(map.entries())
    .map(([category, info]) => ({
      category,
      amount: info.amount,
      count: info.count,
      percentage: grandTotal > 0 ? Math.round((info.amount / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface CashflowPoint {
  label: string;
  key: string;
  pemasukan: number;
  pengeluaran: number;
  selisih: number;
}

export function computeDailySeries(transactions: TransactionRecord[], days = 14): CashflowPoint[] {
  const map = new Map<string, { pemasukan: number; pengeluaran: number }>();

  for (const tx of transactions) {
    if (tx.type !== TransactionType.INCOME && tx.type !== TransactionType.EXPENSE) continue;
    const cur = map.get(tx.date) ?? { pemasukan: 0, pengeluaran: 0 };
    if (tx.type === TransactionType.INCOME) cur.pemasukan += tx.amount;
    else cur.pengeluaran += tx.amount;
    map.set(tx.date, cur);
  }

  const dates = Array.from(map.keys()).sort();
  const sliced = dates.slice(-days);

  return sliced.map((date) => {
    const val = map.get(date) ?? { pemasukan: 0, pengeluaran: 0 };
    return {
      key: date,
      label: formatDateShortID(date),
      pemasukan: val.pemasukan,
      pengeluaran: val.pengeluaran,
      selisih: val.pemasukan - val.pengeluaran,
    };
  });
}

function getWeekStartISO(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // Monday start
  dt.setDate(dt.getDate() + diff);
  const wy = dt.getFullYear();
  const wm = String(dt.getMonth() + 1).padStart(2, '0');
  const wd = String(dt.getDate()).padStart(2, '0');
  return `${wy}-${wm}-${wd}`;
}

export function computeWeeklySeries(transactions: TransactionRecord[], weeks = 8): CashflowPoint[] {
  const map = new Map<string, { pemasukan: number; pengeluaran: number }>();

  for (const tx of transactions) {
    if (tx.type !== TransactionType.INCOME && tx.type !== TransactionType.EXPENSE) continue;
    const weekKey = getWeekStartISO(tx.date);
    const cur = map.get(weekKey) ?? { pemasukan: 0, pengeluaran: 0 };
    if (tx.type === TransactionType.INCOME) cur.pemasukan += tx.amount;
    else cur.pengeluaran += tx.amount;
    map.set(weekKey, cur);
  }

  const keys = Array.from(map.keys()).sort().slice(-weeks);
  return keys.map((key) => {
    const val = map.get(key) ?? { pemasukan: 0, pengeluaran: 0 };
    return {
      key,
      label: `Mgg ${formatDateShortID(key)}`,
      pemasukan: val.pemasukan,
      pengeluaran: val.pengeluaran,
      selisih: val.pemasukan - val.pengeluaran,
    };
  });
}

export function computeMonthlySeries(transactions: TransactionRecord[], months = 6): CashflowPoint[] {
  const map = new Map<string, { pemasukan: number; pengeluaran: number }>();

  for (const tx of transactions) {
    if (tx.type !== TransactionType.INCOME && tx.type !== TransactionType.EXPENSE) continue;
    const monthKey = tx.date.slice(0, 7);
    const cur = map.get(monthKey) ?? { pemasukan: 0, pengeluaran: 0 };
    if (tx.type === TransactionType.INCOME) cur.pemasukan += tx.amount;
    else cur.pengeluaran += tx.amount;
    map.set(monthKey, cur);
  }

  const keys = Array.from(map.keys()).sort().slice(-months);
  return keys.map((key) => {
    const val = map.get(key) ?? { pemasukan: 0, pengeluaran: 0 };
    return {
      key,
      label: formatMonthLabelID(key).replace(/ (\d{4})$/, (_, y) => ` '${y.slice(2)}`),
      pemasukan: val.pemasukan,
      pengeluaran: val.pengeluaran,
      selisih: val.pemasukan - val.pengeluaran,
    };
  });
}

export interface KknProgressPoint {
  date: string;
  label: string;
  totalTerkumpul: number;
  target: number;
}

export function computeSavingsGoalSummaries(
  goals: SavingsGoalRecord[],
  transactions: TransactionRecord[],
  legacyKknTarget: number,
  ownerId: string
): SavingsGoalSummary[] {
  const map = new Map<string, { saved: number; count: number }>();

  for (const tx of transactions) {
    if (
      tx.type !== TransactionType.SAVING_DEPOSIT &&
      tx.type !== TransactionType.SAVING_WITHDRAW
    ) {
      continue;
    }
    const key = tx.category.trim() || 'Tabungan KKN';
    const cur = map.get(key) ?? { saved: 0, count: 0 };
    cur.saved += tx.type === TransactionType.SAVING_DEPOSIT ? tx.amount : -tx.amount;
    cur.count += 1;
    map.set(key, cur);
  }

  const seenNames = new Set<string>();
  const result: SavingsGoalSummary[] = goals.map((g) => {
    seenNames.add(g.name.toLowerCase());
    const stats = map.get(g.name) ?? { saved: 0, count: 0 };
    const savedAmount = Math.max(0, stats.saved);
    const shortfall = Math.max(0, g.target - savedAmount);
    const percent = g.target > 0 ? Math.min(100, Math.round((savedAmount / g.target) * 100)) : 0;
    return {
      ...g,
      savedAmount,
      shortfall,
      percent,
      transactionCount: stats.count,
    };
  });

  // Surface any existing savings transactions whose category has not yet been saved as a goal doc
  for (const [catName, stats] of map.entries()) {
    if (seenNames.has(catName.toLowerCase())) continue;
    const savedAmount = Math.max(0, stats.saved);
    const target = catName === 'Tabungan KKN' ? legacyKknTarget : 0;
    const shortfall = Math.max(0, target - savedAmount);
    const percent = target > 0 ? Math.min(100, Math.round((savedAmount / target) * 100)) : 0;
    result.push({
      id: `legacy_${catName}`,
      ownerId,
      name: catName,
      target,
      note: '',
      createdAtMs: 0,
      updatedAtMs: 0,
      isLegacy: true,
      savedAmount,
      shortfall,
      percent,
      transactionCount: stats.count,
    });
  }

  return result;
}

export function computeKknSeries(
  transactions: TransactionRecord[],
  target: number,
  goalName?: string
): KknProgressPoint[] {
  const savings = sortChronologicalAsc(
    transactions.filter((tx) => {
      const isSaving =
        tx.type === TransactionType.SAVING_DEPOSIT || tx.type === TransactionType.SAVING_WITHDRAW;
      if (!isSaving) return false;
      if (goalName && goalName !== 'all' && tx.category !== goalName) return false;
      return true;
    })
  );

  const byDate = new Map<string, number>();
  let cumulative = 0;

  for (const tx of savings) {
    if (tx.type === TransactionType.SAVING_DEPOSIT) cumulative += tx.amount;
    else cumulative -= tx.amount;
    byDate.set(tx.date, cumulative);
  }

  return Array.from(byDate.entries()).map(([date, totalTerkumpul]) => ({
    date,
    label: formatDateShortID(date),
    totalTerkumpul,
    target,
  }));
}

export function getTransactionTypeLabel(type: TransactionType): string {
  switch (type) {
    case TransactionType.INCOME:
      return 'Pemasukan';
    case TransactionType.EXPENSE:
      return 'Pengeluaran';
    case TransactionType.SAVING_DEPOSIT:
      return 'Setor Tabungan';
    case TransactionType.SAVING_WITHDRAW:
      return 'Tarik Tabungan';
    default:
      return type;
  }
}
