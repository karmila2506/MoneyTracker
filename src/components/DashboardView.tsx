import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  HandCoins,
  MinusCircle,
  Pencil,
  PiggyBank,
  Plus,
  PlusCircle,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ALLOWANCE_PERIOD_DAYS,
  ALLOWANCE_PERIOD_LABELS,
  BudgetSummaryItem,
  NavTab,
  SavingsGoalSummary,
  TransactionRecord,
  TransactionType,
  TransactionWithBalance,
  UserProfile,
} from '../types';
import {
  CashflowPoint,
  CategoryBreakdownItem,
  FinancialSummary,
  getTransactionTypeLabel,
} from '../utils/calculations';
import {
  addDaysISO,
  daysBetweenISO,
  formatDateID,
  formatMonthLabelID,
  formatRupiah,
  formatRupiahCompact,
  getCurrentMonthKey,
  getTodayISO,
} from '../utils/format';

interface DashboardViewProps {
  profile: UserProfile;
  summary: FinancialSummary;
  savingsGoals: SavingsGoalSummary[];
  budgetSummaries: BudgetSummaryItem[];
  expenseBreakdown: CategoryBreakdownItem[];
  chartData: CashflowPoint[];
  recentTransactions: TransactionWithBalance[];
  debtSummary: {
    remainingPayable: number;
    remainingReceivable: number;
    overdueCount: number;
  };
  onQuickAdd: (type: TransactionType) => void;
  onConfirmAllowance: () => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (tx: TransactionRecord) => void;
  onNavigate: (tab: NavTab) => void;
}

const SAGE_BAR_COLORS = [
  '#2D6A4F',
  '#408164',
  '#56967A',
  '#6FA98F',
  '#8ABBA5',
  '#A5CCB9',
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  summary,
  savingsGoals,
  budgetSummaries,
  expenseBreakdown,
  chartData,
  recentTransactions,
  debtSummary,
  onQuickAdd,
  onConfirmAllowance,
  onEditTransaction,
  onDeleteTransaction,
  onNavigate,
}) => {
  const monthLabel = formatMonthLabelID(getCurrentMonthKey());
  const today = getTodayISO();
  const periodDays = ALLOWANCE_PERIOD_DAYS[profile.allowancePeriod];
  const nextDue = profile.lastAllowanceDate
    ? addDaysISO(profile.lastAllowanceDate, periodDays)
    : today;
  const daysUntilDue = daysBetweenISO(today, nextDue);
  const isAllowanceDue = !profile.lastAllowanceDate || daysUntilDue <= 0;

  const warningBudgets = budgetSummaries.filter((b) => b.status !== 'safe');
  const hasAnyBudget = summary.totalBudgetLimit > 0;

  return (
    <div className="space-y-6">
      {/* Greeting row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#76837B]">
            Halo, {profile.displayName || 'Mahasiswa'} · {monthLabel}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight mt-0.5">
            Ringkasan Keuangan
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="self-start sm:self-auto inline-flex items-center gap-1 text-xs font-medium text-[#2D6A4F] hover:text-[#255741] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Lihat laporan lengkap</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Budget Alert Banner if >= 80% or exceeded */}
      {warningBudgets.length > 0 && (
        <div className="bg-[#FEF9EA] border border-[#EFE0B0] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#A16207] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#7A4B04]">
                Peringatan anggaran kategori
              </p>
              <p className="text-xs text-[#8A5A0F] leading-relaxed">
                {warningBudgets
                  .map((b) =>
                    b.status === 'exceeded'
                      ? `${b.category} telah melampaui batas (${b.percentUsed}%)`
                      : `${b.category} hampir habis (${b.percentUsed}%)`
                  )
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('budget')}
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-[#DFC983] bg-white text-xs font-semibold text-[#7A4B04] hover:bg-[#FFFDF6] transition-colors cursor-pointer whitespace-nowrap"
          >
            Atur anggaran
          </button>
        </div>
      )}

      {/* Primary Hero Card matching mockup aesthetic */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium tracking-wide text-[#76837B]">
              Total saldo saat ini
            </p>
            <p className="font-mono text-3xl sm:text-4xl font-bold text-[#2D6A4F] tabular-nums tracking-tight">
              {formatRupiah(summary.totalBalance)}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#536058]">
              <span>
                Saldo utama siap pakai:{' '}
                <strong className="font-mono tabular-nums text-[#1F2A24]">
                  {formatRupiah(summary.mainBalance)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-[#C8C3B5]">·</span>
              <span>
                Ditabung:{' '}
                <strong className="font-mono tabular-nums text-[#2D6A4F]">
                  {formatRupiah(summary.kknBalance)}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#E7E4DA] lg:pl-7">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#536058]">
                <TrendingUp className="w-3.5 h-3.5 text-[#2D6A4F]" />
                <span>Pemasukan</span>
              </div>
              <p className="font-mono text-sm sm:text-base font-semibold text-[#1F2A24] tabular-nums">
                {formatRupiah(summary.monthIncome)}
              </p>
              <p className="text-[11px] text-[#76837B]">Bulan ini</p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#536058]">
                <TrendingDown className="w-3.5 h-3.5 text-[#B84233]" />
                <span>Pengeluaran</span>
              </div>
              <p className="font-mono text-sm sm:text-base font-semibold text-[#1F2A24] tabular-nums">
                {formatRupiah(summary.monthExpense)}
              </p>
              <p className="text-[11px] text-[#76837B]">Bulan ini</p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#536058]">
                <PiggyBank className="w-3.5 h-3.5 text-[#2D6A4F]" />
                <span>Ditabung</span>
              </div>
              <p className="font-mono text-sm sm:text-base font-semibold text-[#1F2A24] tabular-nums">
                {formatRupiah(summary.kknBalance)}
              </p>
              <p className="text-[11px] text-[#76837B]">
                {savingsGoals.length > 0 ? `${savingsGoals.length} pos tabungan` : 'Belum ada pos'}
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-xs text-[#536058]">Sisa anggaran</div>
              <p
                className={`font-mono text-sm sm:text-base font-semibold tabular-nums ${
                  hasAnyBudget && summary.remainingBudget < 0
                    ? 'text-[#B84233]'
                    : 'text-[#1F2A24]'
                }`}
              >
                {hasAnyBudget ? formatRupiah(summary.remainingBudget) : 'Rp0'}
              </p>
              <p className="text-[11px] text-[#76837B]">
                {hasAnyBudget ? `dari ${formatRupiahCompact(summary.totalBudgetLimit)}` : 'Belum diatur'}
              </p>
            </div>
          </div>
        </div>

        {/* Transaksi Cepat — matching mockup */}
        <div className="pt-5 border-t border-[#E7E4DA] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1F2A24]">Transaksi cepat</h2>
            <span className="text-xs text-[#76837B]">Catat dalam hitungan detik</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onQuickAdd(TransactionType.INCOME)}
              className="min-h-[68px] p-4 rounded-xl border border-[#DCE7DF] bg-[#F6FAF7] hover:bg-[#EAF2ED] active:scale-[0.99] transition-all flex sm:flex-col items-center justify-center gap-2.5 cursor-pointer"
            >
              <PlusCircle className="w-5 h-5 text-[#2D6A4F]" />
              <span className="text-sm font-semibold text-[#1F2A24]">Tambah pemasukan</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickAdd(TransactionType.EXPENSE)}
              className="min-h-[68px] p-4 rounded-xl border border-[#F0DDD9] bg-[#FDF7F6] hover:bg-[#FCECE9] active:scale-[0.99] transition-all flex sm:flex-col items-center justify-center gap-2.5 cursor-pointer"
            >
              <MinusCircle className="w-5 h-5 text-[#B84233]" />
              <span className="text-sm font-semibold text-[#1F2A24]">Tambah pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickAdd(TransactionType.SAVING_DEPOSIT)}
              className="min-h-[68px] p-4 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] hover:bg-[#F2EFE7] active:scale-[0.99] transition-all flex sm:flex-col items-center justify-center gap-2.5 cursor-pointer"
            >
              <PiggyBank className="w-5 h-5 text-[#2D6A4F]" />
              <span className="text-sm font-semibold text-[#1F2A24]">Setor tabungan</span>
            </button>
          </div>
        </div>
      </section>

      {/* Two-column: Tabungan KKN + Pengingat Uang Jajan Rutin */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Multi-goal Tabungan Summary Card */}
        <section className="lg:col-span-7 bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="font-display text-base font-semibold text-[#1F2A24]">Tabungan</h2>
              <p className="text-xs text-[#76837B]">
                {savingsGoals.length > 0
                  ? `${savingsGoals.length} pos tabungan aktif · Nama & target bebas diubah`
                  : 'Buat berbagai pos tabungan sesuai kebutuhanmu'}
              </p>
            </div>
            <p className="font-mono text-lg font-bold text-[#2D6A4F] tabular-nums shrink-0">
              {formatRupiah(summary.kknBalance)}
            </p>
          </div>

          {savingsGoals.length === 0 ? (
            <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#EFECE3]">
              <p className="text-xs text-[#536058]">
                Contoh: Tabungan KKN, Dana Darurat, Beli Laptop, atau Liburan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('kkn')}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3F8F5] border border-[#DCE7DF] text-xs font-semibold text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Buat tabungan
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {savingsGoals.slice(0, 3).map((goal) => (
                <div key={goal.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#1F2A24] truncate">{goal.name}</span>
                    <span className="font-mono text-[#536058] tabular-nums shrink-0">
                      <strong className="text-[#2D6A4F]">{formatRupiah(goal.savedAmount)}</strong>
                      {goal.target > 0 ? ` / ${formatRupiah(goal.target)}` : ''}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#EFECE3] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2D6A4F] transition-all duration-300"
                      style={{ width: `${goal.target > 0 ? goal.percent : goal.savedAmount > 0 ? 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-[#536058] pt-2 border-t border-[#EFECE3]">
            <span>
              {savingsGoals.length > 3
                ? `+${savingsGoals.length - 3} pos tabungan lainnya`
                : 'Transfer internal, tidak mengurangi saldo total'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('kkn')}
              className="font-medium text-[#2D6A4F] hover:text-[#255741] cursor-pointer whitespace-nowrap"
            >
              Kelola & ubah nama
            </button>
          </div>
        </section>

        {/* Routine Allowance Confirmation Card (Never auto-adds!) */}
        <section className="lg:col-span-5 bg-[#F4F1EA] border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#536058]">
              Uang jajan rutin · {ALLOWANCE_PERIOD_LABELS[profile.allowancePeriod]}
            </p>
            <p className="font-mono text-xl font-bold text-[#1F2A24] tabular-nums">
              {formatRupiah(profile.allowanceAmount)}
            </p>
            <p className="text-xs text-[#536058] leading-relaxed">
              {profile.lastAllowanceDate
                ? isAllowanceDue
                  ? `Jadwal penerimaan berikutnya (${formatDateID(nextDue)}) sudah tiba.`
                  : `Terakhir dicatat ${formatDateID(profile.lastAllowanceDate)} · Jadwal berikutnya ${formatDateID(nextDue)}.`
                : 'Belum ada penerimaan uang jajan rutin yang dikonfirmasi.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onConfirmAllowance}
            disabled={profile.allowanceAmount <= 0}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D8D4C7] text-sm font-semibold text-[#2D6A4F] hover:border-[#2D6A4F] hover:bg-[#F3F8F5] transition-colors cursor-pointer disabled:opacity-50"
          >
            Catat & konfirmasi diterima
          </button>
        </section>
      </div>

      {/* Hutang & Piutang Quick Summary Strip */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#F4F1EA] text-[#2D6A4F] flex items-center justify-center shrink-0">
            <HandCoins className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#1F2A24]">Ringkasan Hutang & Piutang</h2>
            <p className="text-xs text-[#536058]">
              Hutang saya:{' '}
              <strong className="font-mono text-[#B84233] tabular-nums">
                {formatRupiah(debtSummary.remainingPayable)}
              </strong>{' '}
              · Piutang:{' '}
              <strong className="font-mono text-[#2D6A4F] tabular-nums">
                {formatRupiah(debtSummary.remainingReceivable)}
              </strong>
              {debtSummary.overdueCount > 0 && (
                <span className="text-[#B84233] font-medium">
                  {' '}
                  · {debtSummary.overdueCount} jatuh tempo
                </span>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('debts')}
          className="self-start sm:self-auto px-4 py-2 rounded-xl border border-[#E7E4DA] text-xs font-semibold text-[#2D6A4F] hover:border-[#2D6A4F] hover:bg-[#F3F8F5] transition-colors cursor-pointer whitespace-nowrap"
        >
          Kelola hutang & piutang
        </button>
      </section>

      {/* Charts & Category Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Cashflow Chart */}
        <section className="lg:col-span-7 bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F2A24]">
                Pemasukan & Pengeluaran
              </h2>
              <p className="text-xs text-[#76837B]">Perbandingan arus kas harian</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#536058]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2D6A4F]" />
                Masuk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#C96B5E]" />
                Keluar
              </span>
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-medium text-[#536058]">Belum ada grafik arus kas</p>
              <p className="text-xs text-[#76837B] mt-1 max-w-xs">
                Catat pemasukan atau pengeluaran pertamamu untuk melihat perbandingan otomatis.
              </p>
            </div>
          ) : (
            <div className="w-full h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#76837B', fontSize: 11 }}
                    axisLine={{ stroke: '#E7E4DA' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatRupiahCompact(Number(v)).replace('Rp', '')}
                    tick={{ fill: '#76837B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatRupiah(Number(value)),
                      name === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E7E4DA',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="pemasukan" fill="#2D6A4F" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="pengeluaran" fill="#C96B5E" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Expense Breakdown by Category */}
        <section className="lg:col-span-5 bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F2A24]">
                Pengeluaran per Kategori
              </h2>
              <p className="text-xs text-[#76837B]">{monthLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expense')}
              className="text-xs font-medium text-[#2D6A4F] hover:text-[#255741] cursor-pointer whitespace-nowrap"
            >
              Semua
            </button>
          </div>

          {expenseBreakdown.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-medium text-[#536058]">Belum ada pengeluaran bulan ini</p>
              <p className="text-xs text-[#76837B] mt-1">
                Ringkasan kategori akan muncul otomatis setelah kamu mencatat pengeluaran.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {expenseBreakdown.slice(0, 6).map((item, idx) => (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#1F2A24] truncate">{item.category}</span>
                    <span className="font-mono text-[#536058] tabular-nums shrink-0">
                      {formatRupiah(item.amount)} · {item.percentage}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#F4F1EA] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(4, item.percentage)}%`,
                        backgroundColor: SAGE_BAR_COLORS[idx % SAGE_BAR_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1F2A24]">
              Riwayat transaksi terbaru
            </h2>
            <p className="text-xs text-[#76837B]">6 catatan terakhir dari buku keuanganmu</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-[#2D6A4F] hover:text-[#255741] cursor-pointer whitespace-nowrap"
          >
            Lihat semua
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#536058]">Belum ada transaksi tercatat</p>
            <p className="text-xs text-[#76837B] max-w-sm mx-auto">
              Saldo saat ini Rp0. Mulai dengan mencatat pemasukan uang jajan atau pengeluaran harian
              pertamamu.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => onQuickAdd(TransactionType.INCOME)}
                className="px-4 py-2 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] transition-colors cursor-pointer"
              >
                Catat pemasukan pertama
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#EFECE3]">
            {recentTransactions.map((tx) => {
              const isIncome = tx.type === TransactionType.INCOME;
              const isExpense = tx.type === TransactionType.EXPENSE;
              const isDeposit = tx.type === TransactionType.SAVING_DEPOSIT;
              return (
                <div
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF9F5] -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isIncome
                          ? 'bg-[#EAF2ED] text-[#2D6A4F]'
                          : isExpense
                            ? 'bg-[#FDF2F0] text-[#B84233]'
                            : 'bg-[#F4F1EA] text-[#2D6A4F]'
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : isExpense ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <PiggyBank className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1F2A24] truncate">{tx.title}</p>
                      <p className="text-xs text-[#76837B] truncate">
                        {formatDateID(tx.date)} · {tx.category}
                        {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          isIncome
                            ? 'text-[#2D6A4F]'
                            : isExpense
                              ? 'text-[#B84233]'
                              : 'text-[#1F2A24]'
                        }`}
                      >
                        {isIncome ? '+' : isExpense ? '-' : isDeposit ? '→ ' : '← '}
                        {formatRupiah(tx.amount)}
                      </p>
                      <p className="text-[11px] text-[#76837B]">
                        {isIncome || isExpense ? `Saldo ${formatRupiah(tx.balanceAfterTotal)}` : getTransactionTypeLabel(tx.type)}
                      </p>
                    </div>
                    <div className="hidden sm:flex items-center gap-1 ml-1">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        aria-label="Edit transaksi"
                        className="p-2 rounded-lg text-[#76837B] hover:text-[#2D6A4F] hover:bg-[#EAF2ED] transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx)}
                        aria-label="Hapus transaksi"
                        className="p-2 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
