import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  SavingsGoalSummary,
  TransactionRecord,
  TransactionType,
  TransactionWithBalance,
  UserProfile,
} from '../types';
import {
  computeCategoryBreakdown,
  computeDailySeries,
  computeKknSeries,
  computeMonthlySeries,
  computeWeeklySeries,
  FinancialSummary,
} from '../utils/calculations';
import { exportTransactionsToCsv, exportTransactionsToExcel } from '../utils/export';
import { formatRupiah, formatRupiahCompact } from '../utils/format';

interface ReportsViewProps {
  profile: UserProfile;
  savingsGoals: SavingsGoalSummary[];
  transactions: TransactionRecord[];
  transactionsWithBalance: TransactionWithBalance[];
  summary: FinancialSummary;
}

type ReportTab = 'daily' | 'weekly' | 'monthly' | 'category' | 'kkn';

const CHART_COLORS = [
  '#2D6A4F',
  '#408164',
  '#56967A',
  '#6FA98F',
  '#8ABBA5',
  '#B84233',
  '#C97B4B',
  '#A16207',
  '#6B7280',
  '#9CA3AF',
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  savingsGoals,
  transactions,
  transactionsWithBalance,
  summary,
}) => {
  const [tab, setTab] = useState<ReportTab>('monthly');
  const [selectedGoal, setSelectedGoal] = useState<string>('all');

  const dailySeries = useMemo(() => computeDailySeries(transactions, 14), [transactions]);
  const weeklySeries = useMemo(() => computeWeeklySeries(transactions, 8), [transactions]);
  const monthlySeries = useMemo(() => computeMonthlySeries(transactions, 6), [transactions]);
  const expenseCategories = useMemo(
    () => computeCategoryBreakdown(transactions, TransactionType.EXPENSE),
    [transactions]
  );
  const incomeCategories = useMemo(
    () => computeCategoryBreakdown(transactions, TransactionType.INCOME),
    [transactions]
  );
  const activeGoalTarget = useMemo(() => {
    if (selectedGoal === 'all') {
      return savingsGoals.reduce((sum, g) => sum + (g.target > 0 ? g.target : 0), 0);
    }
    return savingsGoals.find((g) => g.name === selectedGoal)?.target ?? 0;
  }, [savingsGoals, selectedGoal]);

  const kknSeries = useMemo(
    () => computeKknSeries(transactions, activeGoalTarget, selectedGoal),
    [transactions, activeGoalTarget, selectedGoal]
  );

  const activeSeries =
    tab === 'daily' ? dailySeries : tab === 'weekly' ? weeklySeries : monthlySeries;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight">
            Laporan Keuangan
          </h1>
          <p className="text-sm text-[#536058]">
            Analisis arus kas harian, mingguan, bulanan, kategori, serta perkembangan tabungan KKN.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportTransactionsToExcel(transactionsWithBalance, 'MyMoneyTracker_Laporan')
            }
            disabled={transactionsWithBalance.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Ekspor Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportTransactionsToCsv(transactionsWithBalance, 'MyMoneyTracker_Laporan')
            }
            disabled={transactionsWithBalance.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#E7E4DA] bg-white text-xs font-semibold text-[#1F2A24] hover:bg-[#F4F1EA] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-[#76837B]">Total pemasukan</p>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#2D6A4F] tabular-nums">
            {formatRupiah(summary.totalIncome)}
          </p>
        </div>
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-[#76837B]">Total pengeluaran</p>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#B84233] tabular-nums">
            {formatRupiah(summary.totalExpense)}
          </p>
        </div>
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-[#76837B]">Selisih bersih</p>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#1F2A24] tabular-nums">
            {formatRupiah(summary.totalBalance)}
          </p>
        </div>
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-[#76837B]">Total semua tabungan</p>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#2D6A4F] tabular-nums">
            {formatRupiah(summary.kknBalance)}
          </p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F4F1EA] rounded-xl overflow-x-auto w-fit max-w-full">
        {(
          [
            ['daily', 'Harian'],
            ['weekly', 'Mingguan'],
            ['monthly', 'Bulanan'],
            ['category', 'Kategori'],
            ['kkn', 'Tabungan'],
          ] as [ReportTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              tab === key
                ? 'bg-white text-[#2D6A4F] shadow-xs'
                : 'text-[#536058] hover:text-[#1F2A24]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Daily / Weekly / Monthly Cashflow */}
      {(tab === 'daily' || tab === 'weekly' || tab === 'monthly') && (
        <div className="space-y-5">
          <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1F2A24]">
                  Perbandingan Pemasukan & Pengeluaran (
                  {tab === 'daily' ? 'Harian' : tab === 'weekly' ? 'Mingguan' : 'Bulanan'})
                </h2>
                <p className="text-xs text-[#76837B]">
                  Data asli dihitung langsung dari transaksimu
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#536058]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#2D6A4F]" />
                  Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#C96B5E]" />
                  Pengeluaran
                </span>
              </div>
            </div>

            {activeSeries.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm font-medium text-[#536058]">Belum ada data untuk ditampilkan</p>
                <p className="text-xs text-[#76837B] mt-1">
                  Tambahkan pemasukan atau pengeluaran untuk membentuk grafik otomatis.
                </p>
              </div>
            ) : (
              <div className="w-full h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeSeries} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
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
                    <Bar dataKey="pemasukan" fill="#2D6A4F" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="pengeluaran" fill="#C96B5E" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {activeSeries.length > 0 && (
            <section className="bg-white border border-[#E7E4DA] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E7E4DA] bg-[#FAF9F5] text-xs font-medium text-[#536058]">
                      <th className="py-3 px-4">Periode</th>
                      <th className="py-3 px-4 text-right">Pemasukan</th>
                      <th className="py-3 px-4 text-right">Pengeluaran</th>
                      <th className="py-3 px-4 text-right">Selisih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE3] text-sm">
                    {[...activeSeries].reverse().map((row) => (
                      <tr key={row.key}>
                        <td className="py-3 px-4 font-medium text-[#1F2A24]">{row.label}</td>
                        <td className="py-3 px-4 text-right font-mono text-[#2D6A4F] tabular-nums">
                          {formatRupiah(row.pemasukan)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[#B84233] tabular-nums">
                          {formatRupiah(row.pengeluaran)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            row.selisih >= 0 ? 'text-[#1F2A24]' : 'text-[#B84233]'
                          }`}
                        >
                          {row.selisih >= 0 ? '+' : ''}
                          {formatRupiah(row.selisih)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Category Breakdown */}
      {tab === 'category' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F2A24]">
                Distribusi Pengeluaran per Kategori
              </h2>
              <p className="text-xs text-[#76837B]">Akumulasi seluruh pengeluaran konsumsi</p>
            </div>

            {expenseCategories.length === 0 ? (
              <div className="h-[240px] flex items-center justify-center text-xs text-[#76837B]">
                Belum ada pengeluaran tercatat.
              </div>
            ) : (
              <>
                <div className="w-full h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseCategories}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={88}
                        paddingAngle={2}
                      >
                        {expenseCategories.map((item, i) => (
                          <Cell
                            key={item.category}
                            fill={CHART_COLORS[i % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: unknown) => formatRupiah(Number(value))}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E7E4DA',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="divide-y divide-[#EFECE3]">
                  {expenseCategories.map((item, i) => (
                    <div
                      key={item.category}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                        />
                        <span className="text-[#1F2A24] font-medium truncate">{item.category}</span>
                        <span className="text-[#76837B]">({item.count}x)</span>
                      </div>
                      <span className="font-mono text-[#1F2A24] tabular-nums shrink-0">
                        {formatRupiah(item.amount)} · {item.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F2A24]">
                Sumber Pemasukan
              </h2>
              <p className="text-xs text-[#76837B]">Akumulasi seluruh dana masuk</p>
            </div>

            {incomeCategories.length === 0 ? (
              <div className="h-[240px] flex items-center justify-center text-xs text-[#76837B]">
                Belum ada pemasukan tercatat.
              </div>
            ) : (
              <div className="space-y-4">
                {incomeCategories.map((item, i) => (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#1F2A24] truncate">
                        {item.category} ({item.count}x)
                      </span>
                      <span className="font-mono text-[#2D6A4F] font-semibold tabular-nums shrink-0">
                        {formatRupiah(item.amount)} · {item.percentage}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#F4F1EA] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, item.percentage)}%`,
                          backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Savings Progress Chart */}
      {tab === 'kkn' && (
        <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1F2A24]">
                Perkembangan Tabungan
              </h2>
              <p className="text-xs text-[#76837B]">
                {activeGoalTarget > 0
                  ? `Target ${selectedGoal === 'all' ? 'gabungan' : selectedGoal}: ${formatRupiah(activeGoalTarget)}`
                  : 'Target belum diatur. Kamu bisa mengatur nama & target di menu Tabungan.'}
              </p>
            </div>
            {savingsGoals.length > 0 && (
              <select
                value={selectedGoal}
                onChange={(e) => setSelectedGoal(e.target.value)}
                aria-label="Pilih pos tabungan"
                className="min-h-[38px] px-3 rounded-xl border border-[#E7E4DA] bg-white text-xs text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              >
                <option value="all">Semua tabungan</option>
                {savingsGoals.map((g) => (
                  <option key={g.id} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {kknSeries.length === 0 ? (
            <div className="h-[260px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-medium text-[#536058]">
                Belum ada riwayat setoran tabungan
              </p>
              <p className="text-xs text-[#76837B] mt-1">
                Grafik pertumbuhan tabungan akan muncul setelah setoran pertama dilakukan.
              </p>
            </div>
          ) : (
            <div className="w-full h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={kknSeries} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="kknGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2D6A4F" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2D6A4F" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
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
                    formatter={(value: unknown) => [formatRupiah(Number(value)), 'Total terkumpul']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E7E4DA',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  {activeGoalTarget > 0 && (
                    <ReferenceLine
                      y={activeGoalTarget}
                      stroke="#A16207"
                      strokeDasharray="4 4"
                      label={{
                        value: 'Target',
                        position: 'insideTopRight',
                        fill: '#A16207',
                        fontSize: 11,
                      }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="totalTerkumpul"
                    stroke="#2D6A4F"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#kknGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
