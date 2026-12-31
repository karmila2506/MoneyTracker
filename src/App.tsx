import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  HandCoins,
  LayoutGrid,
  Menu,
  PiggyBank,
  Plus,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BudgetView } from './components/BudgetView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { DebtsView } from './components/DebtsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseView } from './components/ExpenseView';
import { HistoryView } from './components/HistoryView';
import { IncomeView } from './components/IncomeView';
import { KknSavingsView } from './components/KknSavingsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { TransactionModal } from './components/TransactionModal';
import {
  auth,
  createDebt,
  createSavingsGoal,
  createTransaction,
  db,
  editDebt,
  editSavingsGoal,
  editTransaction,
  ensureUserProfile,
  handleFirestoreError,
  OperationType,
  recordDebtPayment,
  removeBudget,
  removeDebt,
  removeSavingsGoal,
  removeTransaction,
  saveBudgetLimit,
  signOutUser,
  timestampToMs,
  updateUserProfileFields,
} from './lib/firebase';
import {
  ALLOWANCE_PERIOD_LABELS,
  BudgetRecord,
  DebtFormInput,
  DebtRecord,
  DebtStatus,
  DebtType,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  NavTab,
  SavingsGoalFormInput,
  SavingsGoalRecord,
  SavingsGoalSummary,
  TransactionFormInput,
  TransactionRecord,
  TransactionType,
  UserProfile,
} from './types';
import {
  computeBudgetSummaries,
  computeCategoryBreakdown,
  computeDailySeries,
  computeFinancialSummary,
  computeSavingsGoalSummaries,
  computeTransactionsWithBalance,
  sortChronologicalDesc,
} from './utils/calculations';
import { formatDateID, formatRupiah, getCurrentMonthKey, getTodayISO } from './utils/format';

const SIDEBAR_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'income', label: 'Pemasukan', icon: ArrowDownLeft },
  { id: 'expense', label: 'Pengeluaran', icon: ArrowUpRight },
  { id: 'budget', label: 'Anggaran', icon: Wallet },
  { id: 'kkn', label: 'Tabungan', icon: PiggyBank },
  { id: 'debts', label: 'Hutang & Piutang', icon: HandCoins },
  { id: 'history', label: 'Riwayat', icon: ArrowLeftRight },
  { id: 'reports', label: 'Laporan', icon: BarChart3 },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

function MyMoneyApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoalRecord[]>([]);
  const [dataReady, setDataReady] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Transaction modal state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>(TransactionType.EXPENSE);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [txPrefill, setTxPrefill] = useState<Partial<TransactionFormInput> | null>(null);

  // Confirmation dialogs
  const [deletingTx, setDeletingTx] = useState<TransactionRecord | null>(null);
  const [deletingBudget, setDeletingBudget] = useState<{ id: string; category: string } | null>(null);
  const [deletingDebt, setDeletingDebt] = useState<DebtRecord | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<SavingsGoalSummary | null>(null);
  const [allowanceConfirmOpen, setAllowanceConfirmOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<string>('');
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3000);
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setTransactions([]);
        setBudgets([]);
        setDebts([]);
        setSavingsGoals([]);
        setDataReady(false);
        setAuthReady(true);
        return;
      }

      try {
        const ensured = await ensureUserProfile(nextUser);
        setProfile(ensured);
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Firestore real-time listeners (strictly gated on authReady && uid && profile loaded)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid || !profile) return;

    const userDocRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch (wrapped) {
          setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const txPath = `users/${uid}/transactions`;
    const txQuery = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const rows: TransactionRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            type: data.type as TransactionType,
            date: String(data.date ?? ''),
            title: String(data.title ?? ''),
            category: String(data.category ?? ''),
            amount: Number(data.amount ?? 0),
            paymentMethod: String(data.paymentMethod ?? ''),
            note: String(data.note ?? ''),
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setTransactions(rows);
        setDataReady(true);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, txPath);
        } catch (wrapped) {
          setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const budgetPath = `users/${uid}/budgets`;
    const budgetQuery = query(
      collection(db, 'users', uid, 'budgets'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubBudgets = onSnapshot(
      budgetQuery,
      (snap) => {
        const rows: BudgetRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            category: String(data.category ?? ''),
            limit: Number(data.limit ?? 0),
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setBudgets(rows);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, budgetPath);
        } catch (wrapped) {
          setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const debtPath = `users/${uid}/debts`;
    const debtQuery = query(
      collection(db, 'users', uid, 'debts'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const unsubDebts = onSnapshot(
      debtQuery,
      (snap) => {
        const rows: DebtRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            type: data.type as DebtType,
            personName: String(data.personName ?? ''),
            title: String(data.title ?? ''),
            amount: Number(data.amount ?? 0),
            paidAmount: Number(data.paidAmount ?? 0),
            date: String(data.date ?? ''),
            dueDate: String(data.dueDate ?? ''),
            status: data.status as DebtStatus,
            note: String(data.note ?? ''),
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setDebts(rows);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, debtPath);
        } catch (wrapped) {
          setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const goalsPath = `users/${uid}/savingsGoals`;
    const goalsQuery = query(
      collection(db, 'users', uid, 'savingsGoals'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsubGoals = onSnapshot(
      goalsQuery,
      (snap) => {
        const rows: SavingsGoalRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId ?? uid),
              name: String(data.name ?? ''),
              target: Number(data.target ?? 0),
              note: String(data.note ?? ''),
              createdAtMs: timestampToMs(data.createdAt),
              updatedAtMs: timestampToMs(data.updatedAt),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        setSavingsGoals(rows);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, goalsPath);
        } catch (wrapped) {
          setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => {
      unsubProfile();
      unsubTx();
      unsubBudgets();
      unsubDebts();
      unsubGoals();
    };
    // Only re-subscribe when auth identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, uid, Boolean(profile)]);

  const monthKey = getCurrentMonthKey();

  const summary = useMemo(
    () => computeFinancialSummary(transactions, budgets, monthKey),
    [transactions, budgets, monthKey]
  );

  const transactionsWithBalance = useMemo(
    () => computeTransactionsWithBalance(transactions),
    [transactions]
  );

  const budgetSummaries = useMemo(
    () =>
      computeBudgetSummaries(
        transactions,
        budgets,
        profile?.expenseCategories ?? DEFAULT_EXPENSE_CATEGORIES,
        monthKey
      ),
    [transactions, budgets, profile?.expenseCategories, monthKey]
  );

  const monthExpenseBreakdown = useMemo(
    () => computeCategoryBreakdown(transactions, TransactionType.EXPENSE, monthKey),
    [transactions, monthKey]
  );

  const dashboardChartData = useMemo(() => computeDailySeries(transactions, 10), [transactions]);

  const incomeTransactions = useMemo(
    () => sortChronologicalDesc(transactions.filter((t) => t.type === TransactionType.INCOME)),
    [transactions]
  );

  const expenseTransactions = useMemo(
    () => sortChronologicalDesc(transactions.filter((t) => t.type === TransactionType.EXPENSE)),
    [transactions]
  );

  const kknTransactions = useMemo(
    () =>
      sortChronologicalDesc(
        transactions.filter(
          (t) =>
            t.type === TransactionType.SAVING_DEPOSIT || t.type === TransactionType.SAVING_WITHDRAW
        )
      ),
    [transactions]
  );

  const allCategories = useMemo(() => {
    const set = new Set<string>([
      ...(profile?.incomeCategories ?? DEFAULT_INCOME_CATEGORIES),
      ...(profile?.expenseCategories ?? DEFAULT_EXPENSE_CATEGORIES),
      ...transactions.map((t) => t.category),
    ]);
    return Array.from(set).sort();
  }, [profile, transactions]);

  const debtSummary = useMemo(() => {
    const today = getTodayISO();
    let remainingPayable = 0;
    let remainingReceivable = 0;
    let overdueCount = 0;
    for (const d of debts) {
      const rem = Math.max(0, d.amount - d.paidAmount);
      if (d.status !== DebtStatus.PAID && rem > 0) {
        if (d.type === DebtType.PAYABLE) remainingPayable += rem;
        else remainingReceivable += rem;
        if (d.dueDate && d.dueDate < today) overdueCount += 1;
      }
    }
    return { remainingPayable, remainingReceivable, overdueCount };
  }, [debts]);

  const savingsGoalSummaries = useMemo(
    () =>
      computeSavingsGoalSummaries(
        savingsGoals,
        transactions,
        profile?.kknTarget ?? 0,
        uid ?? ''
      ),
    [savingsGoals, transactions, profile?.kknTarget, uid]
  );

  // Handlers
  const handleEditGoal = async (goal: SavingsGoalSummary, input: SavingsGoalFormInput) => {
    if (!uid) return;
    const matchingTxIds = transactions
      .filter(
        (t) =>
          (t.type === TransactionType.SAVING_DEPOSIT ||
            t.type === TransactionType.SAVING_WITHDRAW) &&
          t.category === goal.name
      )
      .map((t) => t.id);

    if (goal.isLegacy) {
      // Promote legacy virtual goal into a real Firestore document and sync its tx categories
      const newId = await createSavingsGoal(uid, { ...input, name: goal.name });
      await editSavingsGoal(uid, newId, goal.name, input, matchingTxIds);
    } else {
      await editSavingsGoal(uid, goal.id, goal.name, input, matchingTxIds);
    }
    showToast(`Tabungan "${input.name}" berhasil diperbarui.`);
  };

  const handleConfirmDeleteGoal = async () => {
    if (!uid || !deletingGoal || deletingGoal.isLegacy) {
      setDeletingGoal(null);
      return;
    }
    setConfirmLoading(true);
    try {
      await removeSavingsGoal(uid, deletingGoal.id);
      setDeletingGoal(null);
      showToast(`Pos tabungan "${deletingGoal.name}" dihapus.`);
    } finally {
      setConfirmLoading(false);
    }
  };
  const handleRecordDebtPayment = async (
    debt: DebtRecord,
    paymentAmount: number,
    syncToMainBalance: boolean
  ) => {
    if (!uid) return;
    await recordDebtPayment(uid, debt.id, debt.amount, debt.paidAmount + paymentAmount);
    if (syncToMainBalance) {
      const isPayable = debt.type === DebtType.PAYABLE;
      await createTransaction(uid, {
        type: isPayable ? TransactionType.EXPENSE : TransactionType.INCOME,
        date: getTodayISO(),
        title: isPayable
          ? `Pelunasan hutang: ${debt.personName}`
          : `Pelunasan piutang: ${debt.personName}`,
        category: isPayable ? 'Lainnya' : 'Pemasukan lainnya',
        amount: paymentAmount,
        paymentMethod: isPayable ? 'Tunai' : '',
        note: `${debt.title} (tercatat dari menu Hutang & Piutang)`,
      });
    }
    showToast(
      debt.paidAmount + paymentAmount >= debt.amount
        ? 'Catatan berhasil ditandai lunas.'
        : 'Pembayaran cicilan berhasil disimpan.'
    );
  };

  const handleConfirmDeleteDebt = async () => {
    if (!uid || !deletingDebt) return;
    setConfirmLoading(true);
    try {
      await removeDebt(uid, deletingDebt.id);
      setDeletingDebt(null);
      showToast('Catatan hutang/piutang dihapus.');
    } finally {
      setConfirmLoading(false);
    }
  };
  const openQuickAdd = (type: TransactionType, prefill?: Partial<TransactionFormInput>) => {
    setEditingTx(null);
    setTxModalType(type);
    setTxPrefill(prefill ?? null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: TransactionRecord) => {
    setEditingTx(tx);
    setTxModalType(tx.type);
    setTxPrefill(null);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = async (input: TransactionFormInput, editingId?: string) => {
    if (!uid) return;
    if (editingId) {
      await editTransaction(uid, editingId, input);
      showToast('Transaksi berhasil diperbarui.');
    } else {
      await createTransaction(uid, input);
      showToast('Transaksi berhasil disimpan.');
    }
  };

  const handleConfirmDeleteTx = async () => {
    if (!uid || !deletingTx) return;
    setConfirmLoading(true);
    try {
      await removeTransaction(uid, deletingTx.id);
      setDeletingTx(null);
      showToast('Transaksi berhasil dihapus.');
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleConfirmDeleteBudget = async () => {
    if (!uid || !deletingBudget) return;
    setConfirmLoading(true);
    try {
      await removeBudget(uid, deletingBudget.id);
      setDeletingBudget(null);
      showToast(`Anggaran ${deletingBudget.category} dihapus.`);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleConfirmRoutineAllowance = async () => {
    if (!uid || !profile || profile.allowanceAmount <= 0) return;
    setConfirmLoading(true);
    try {
      const today = getTodayISO();
      await createTransaction(uid, {
        type: TransactionType.INCOME,
        date: today,
        title: `Uang jajan rutin (${ALLOWANCE_PERIOD_LABELS[profile.allowancePeriod].toLowerCase()})`,
        category: profile.incomeCategories[0] ?? 'Uang jajan dari orang tua',
        amount: profile.allowanceAmount,
        paymentMethod: '',
        note: `Konfirmasi penerimaan uang jajan tanggal ${formatDateID(today)}`,
      });
      await updateUserProfileFields(uid, { lastAllowanceDate: today });
      setAllowanceConfirmOpen(false);
      showToast(`Pemasukan ${formatRupiah(profile.allowanceAmount)} berhasil dicatat.`);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleNavigate = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center mx-auto">
            <Wallet className="w-5 h-5" />
          </div>
          <p className="text-sm text-[#536058]">Memuat MyMoney Tracker...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <AuthGate />;
  }

  const activeNavTitle = SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label ?? 'MyMoney Tracker';

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#1F2A24] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#E7E4DA] sticky top-0 h-screen">
        <div className="px-6 py-6 flex items-center gap-2.5 border-b border-[#EFECE3]">
          <div className="w-9 h-9 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-[#1F2A24] whitespace-nowrap">
            MyMoney Tracker
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu utama">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#EAF2ED] text-[#2D6A4F] font-semibold'
                    : 'text-[#536058] hover:bg-[#FAF9F5] hover:text-[#1F2A24]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EFECE3] space-y-3">
          <button
            type="button"
            onClick={() => openQuickAdd(TransactionType.EXPENSE)}
            className="w-full min-h-[42px] px-4 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat transaksi
          </button>
          <p className="text-[11px] text-[#76837B] truncate px-1">{user.email}</p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Compact Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#FAF9F5]/95 backdrop-blur-md border-b border-[#E7E4DA] px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <span className="font-display text-base font-bold text-[#1F2A24] truncate">
              {activeTab === 'dashboard' ? 'MyMoney Tracker' : activeNavTitle}
            </span>
          </div>
          <button
            type="button"
            onClick={() => openQuickAdd(TransactionType.EXPENSE)}
            className="min-h-[36px] px-3 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Catat
          </button>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-24 lg:pb-10">
          {!dataReady ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 w-56 bg-[#EAE6DA] rounded-xl" />
              <div className="h-44 w-full bg-white border border-[#E7E4DA] rounded-2xl" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="h-40 bg-white border border-[#E7E4DA] rounded-2xl" />
                <div className="h-40 bg-white border border-[#E7E4DA] rounded-2xl" />
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  profile={profile}
                  summary={summary}
                  savingsGoals={savingsGoalSummaries}
                  budgetSummaries={budgetSummaries}
                  expenseBreakdown={monthExpenseBreakdown}
                  chartData={dashboardChartData}
                  recentTransactions={transactionsWithBalance.slice(0, 6)}
                  debtSummary={debtSummary}
                  onQuickAdd={(type) => openQuickAdd(type)}
                  onConfirmAllowance={() => setAllowanceConfirmOpen(true)}
                  onEditTransaction={openEditTx}
                  onDeleteTransaction={(tx) => setDeletingTx(tx)}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === 'income' && (
                <IncomeView
                  profile={profile}
                  incomeTransactions={incomeTransactions}
                  monthIncome={summary.monthIncome}
                  totalIncome={summary.totalIncome}
                  onAddIncome={async (input) => {
                    await handleSaveTransaction(input);
                  }}
                  onConfirmAllowance={() => setAllowanceConfirmOpen(true)}
                  onEditTransaction={openEditTx}
                  onDeleteTransaction={(tx) => setDeletingTx(tx)}
                />
              )}

              {activeTab === 'expense' && (
                <ExpenseView
                  profile={profile}
                  expenseTransactions={expenseTransactions}
                  monthExpense={summary.monthExpense}
                  mainBalance={summary.mainBalance}
                  onAddExpense={async (input) => {
                    await handleSaveTransaction(input);
                  }}
                  onEditTransaction={openEditTx}
                  onDeleteTransaction={(tx) => setDeletingTx(tx)}
                />
              )}

              {activeTab === 'budget' && (
                <BudgetView
                  budgetSummaries={budgetSummaries}
                  totalBudgetLimit={summary.totalBudgetLimit}
                  totalBudgetSpent={summary.totalBudgetSpent}
                  remainingBudget={summary.remainingBudget}
                  onSaveBudget={async (cat, limitAmount) => {
                    await saveBudgetLimit(uid!, cat, limitAmount);
                    showToast(`Anggaran ${cat} diperbarui.`);
                  }}
                  onDeleteBudget={(id, category) => setDeletingBudget({ id, category })}
                />
              )}

              {activeTab === 'kkn' && (
                <KknSavingsView
                  goals={savingsGoalSummaries}
                  savingTransactions={kknTransactions}
                  totalSaved={summary.kknBalance}
                  mainBalance={summary.mainBalance}
                  onCreateGoal={async (input) => {
                    await createSavingsGoal(uid!, input);
                    showToast(`Pos tabungan "${input.name}" ditambahkan.`);
                  }}
                  onEditGoal={handleEditGoal}
                  onDeleteGoal={(g) => setDeletingGoal(g)}
                  onSaveTransfer={async (input) => {
                    await handleSaveTransaction(input);
                  }}
                  onEditTransaction={openEditTx}
                  onDeleteTransaction={(tx) => setDeletingTx(tx)}
                />
              )}

              {activeTab === 'debts' && (
                <DebtsView
                  debts={debts}
                  onCreateDebt={async (input: DebtFormInput) => {
                    await createDebt(uid!, input);
                    showToast('Catatan hutang/piutang disimpan.');
                  }}
                  onEditDebt={async (id: string, input: DebtFormInput) => {
                    await editDebt(uid!, id, input);
                    showToast('Catatan hutang/piutang diperbarui.');
                  }}
                  onRecordPayment={handleRecordDebtPayment}
                  onDeleteDebt={(d) => setDeletingDebt(d)}
                />
              )}

              {activeTab === 'history' && (
                <HistoryView
                  transactions={transactionsWithBalance}
                  allCategories={allCategories}
                  onEditTransaction={openEditTx}
                  onDeleteTransaction={(tx) => setDeletingTx(tx)}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  profile={profile}
                  savingsGoals={savingsGoalSummaries}
                  transactions={transactions}
                  transactionsWithBalance={transactionsWithBalance}
                  summary={summary}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  profile={profile}
                  userEmail={user.email ?? ''}
                  onSaveProfile={async (updates) => {
                    await updateUserProfileFields(uid!, updates);
                  }}
                  onNavigate={handleNavigate}
                  onSignOut={() => void signOutUser()}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5 icons matching mockup) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E7E4DA] pb-safe"
        aria-label="Navigasi bawah"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {(
            [
              { id: 'dashboard', label: 'Ringkasan', icon: LayoutGrid },
              { id: 'history', label: 'Riwayat', icon: ArrowLeftRight },
              { id: 'kkn', label: 'Tabungan', icon: PiggyBank },
              { id: 'reports', label: 'Laporan', icon: BarChart3 },
            ] as { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-1 cursor-pointer transition-colors ${
                  active ? 'text-[#2D6A4F]' : 'text-[#76837B]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 cursor-pointer transition-colors ${
              ['income', 'expense', 'budget', 'debts', 'settings'].includes(activeTab)
                ? 'text-[#2D6A4F]'
                : 'text-[#76837B]'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">Menu</span>
          </button>
        </div>
      </nav>

      {/* Mobile Menu Sheet for remaining sections */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-[#1F2A24]/40 backdrop-blur-[2px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl border-t border-[#E7E4DA] p-5 pb-safe space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-[#D5D1C5] mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#1F2A24]">Menu lainnya</h2>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="p-2 rounded-xl text-[#76837B] hover:bg-[#F4F1EA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { id: 'income', label: 'Pemasukan', icon: ArrowDownLeft },
                  { id: 'expense', label: 'Pengeluaran', icon: ArrowUpRight },
                  { id: 'budget', label: 'Anggaran', icon: Wallet },
                  { id: 'debts', label: 'Hutang & Piutang', icon: HandCoins },
                  { id: 'settings', label: 'Pengaturan', icon: Settings },
                ] as { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`min-h-[56px] p-4 rounded-2xl border flex items-center gap-3 text-sm font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#EAF2ED] border-[#CBE0D2] text-[#2D6A4F] font-semibold'
                        : 'bg-[#FAF9F5] border-[#E7E4DA] text-[#1F2A24]'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Transaction Create/Edit Modal */}
      <TransactionModal
        open={txModalOpen}
        initialType={txModalType}
        editingTransaction={editingTx}
        prefill={txPrefill}
        incomeCategories={profile.incomeCategories}
        expenseCategories={profile.expenseCategories}
        savingsGoals={savingsGoalSummaries}
        availableMainBalance={summary.mainBalance}
        availableKknBalance={summary.kknBalance}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
          setTxPrefill(null);
        }}
        onSubmit={handleSaveTransaction}
      />

      {/* Delete Savings Goal Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingGoal)}
        title="Hapus pos tabungan?"
        description={
          deletingGoal
            ? `Pos "${deletingGoal.name}" akan dihapus dari daftar target. Riwayat transfer lama tetap tersimpan di menu Riwayat sehingga total saldo tetap akurat.`
            : ''
        }
        confirmLabel="Ya, hapus"
        variant="danger"
        loading={confirmLoading}
        onConfirm={() => void handleConfirmDeleteGoal()}
        onCancel={() => setDeletingGoal(null)}
      />

      {/* Delete Transaction Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Hapus transaksi ini?"
        description={
          deletingTx
            ? `Transaksi "${deletingTx.title}" sebesar ${formatRupiah(deletingTx.amount)} akan dihapus permanen dan saldo akan dihitung ulang otomatis.`
            : ''
        }
        confirmLabel="Ya, hapus"
        variant="danger"
        loading={confirmLoading}
        onConfirm={() => void handleConfirmDeleteTx()}
        onCancel={() => setDeletingTx(null)}
      />

      {/* Delete Budget Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingBudget)}
        title="Hapus batas anggaran?"
        description={
          deletingBudget
            ? `Batas anggaran bulanan untuk kategori "${deletingBudget.category}" akan dihapus.`
            : ''
        }
        confirmLabel="Ya, hapus"
        variant="danger"
        loading={confirmLoading}
        onConfirm={() => void handleConfirmDeleteBudget()}
        onCancel={() => setDeletingBudget(null)}
      />

      {/* Delete Debt Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingDebt)}
        title="Hapus catatan hutang/piutang?"
        description={
          deletingDebt
            ? `Catatan "${deletingDebt.title}" dengan ${deletingDebt.personName} (${formatRupiah(deletingDebt.amount)}) akan dihapus permanen.`
            : ''
        }
        confirmLabel="Ya, hapus"
        variant="danger"
        loading={confirmLoading}
        onConfirm={() => void handleConfirmDeleteDebt()}
        onCancel={() => setDeletingDebt(null)}
      />

      {/* Routine Allowance Confirmation (never auto-adds!) */}
      <ConfirmDialog
        open={allowanceConfirmOpen}
        title="Konfirmasi terima uang jajan?"
        description={`Apakah Anda sudah menerima uang jajan rutin sebesar ${formatRupiah(profile.allowanceAmount)} (${ALLOWANCE_PERIOD_LABELS[profile.allowancePeriod].toLowerCase()}) pada hari ini? Jika dikonfirmasi, pemasukan akan dicatat ke saldo Anda.`}
        confirmLabel="Ya, sudah diterima"
        variant="primary"
        loading={confirmLoading}
        onConfirm={() => void handleConfirmRoutineAllowance()}
        onCancel={() => setAllowanceConfirmOpen(false)}
      />

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-40 px-4 py-3 rounded-xl bg-[#1F2A24] text-white text-xs font-medium shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MyMoneyApp />
    </ErrorBoundary>
  );
}
