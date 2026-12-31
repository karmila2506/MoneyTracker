import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  Pencil,
  PiggyBank,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { TransactionRecord, TransactionType, TransactionWithBalance } from '../types';
import { getTransactionTypeLabel } from '../utils/calculations';
import { exportTransactionsToCsv, exportTransactionsToExcel } from '../utils/export';
import { formatDateID, formatRupiah } from '../utils/format';

interface HistoryViewProps {
  transactions: TransactionWithBalance[];
  allCategories: string[];
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (tx: TransactionRecord) => void;
}

type TypeFilter = 'all' | 'income' | 'expense' | 'saving';

export const HistoryView: React.FC<HistoryViewProps> = ({
  transactions,
  allCategories,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter === 'income' && tx.type !== TransactionType.INCOME) return false;
      if (typeFilter === 'expense' && tx.type !== TransactionType.EXPENSE) return false;
      if (
        typeFilter === 'saving' &&
        tx.type !== TransactionType.SAVING_DEPOSIT &&
        tx.type !== TransactionType.SAVING_WITHDRAW
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      if (q) {
        const hay = `${tx.title} ${tx.category} ${tx.note} ${tx.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, categoryFilter, dateFrom, dateTo, search]);

  const hasFilters =
    typeFilter !== 'all' || categoryFilter !== 'all' || dateFrom !== '' || dateTo !== '' || search !== '';

  const resetFilters = () => {
    setTypeFilter('all');
    setCategoryFilter('all');
    setDateFrom('');
    setDateTo('');
    setSearch('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight">
            Riwayat Transaksi
          </h1>
          <p className="text-sm text-[#536058]">
            Seluruh catatan keuangan kronologis lengkap dengan saldo setelah setiap transaksi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportTransactionsToExcel(filtered, 'MyMoneyTracker_Riwayat')}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => exportTransactionsToCsv(filtered, 'MyMoneyTracker_Riwayat')}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#E7E4DA] bg-white text-xs font-semibold text-[#1F2A24] hover:bg-[#F4F1EA] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#76837B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama transaksi, kategori, atau keterangan..."
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F4F1EA] rounded-xl overflow-x-auto">
            {(
              [
                ['all', 'Semua'],
                ['income', 'Masuk'],
                ['expense', 'Keluar'],
                ['saving', 'Tabungan KKN'],
              ] as [TypeFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  typeFilter === key
                    ? 'bg-white text-[#2D6A4F] shadow-xs'
                    : 'text-[#536058] hover:text-[#1F2A24]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label htmlFor="flt-cat" className="block text-xs font-medium text-[#536058] mb-1">
              Kategori
            </label>
            <select
              id="flt-cat"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#E7E4DA] bg-white text-xs text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
            >
              <option value="all">Semua kategori</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="flt-from" className="block text-xs font-medium text-[#536058] mb-1">
              Dari tanggal
            </label>
            <input
              id="flt-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#E7E4DA] bg-white text-xs text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label htmlFor="flt-to" className="block text-xs font-medium text-[#536058] mb-1">
                Sampai tanggal
              </label>
              <input
                id="flt-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E7E4DA] bg-white text-xs text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[40px] px-3 rounded-xl border border-[#E7E4DA] text-xs font-medium text-[#536058] hover:bg-[#F4F1EA] inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFECE3] flex items-center justify-between text-xs text-[#536058]">
          <span>
            Menampilkan <strong className="text-[#1F2A24] tabular-nums">{filtered.length}</strong>{' '}
            dari {transactions.length} transaksi
          </span>
          <span className="hidden sm:inline text-[#76837B]">Urutan terbaru ke terlama</span>
        </div>

        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-medium text-[#536058]">
              {transactions.length === 0
                ? 'Belum ada transaksi tercatat'
                : 'Tidak ada transaksi yang sesuai filter'}
            </p>
            <p className="text-xs text-[#76837B] mt-1">
              {transactions.length === 0
                ? 'Catat pemasukan atau pengeluaran pertamamu untuk mengisi riwayat ini.'
                : 'Ubah kata kunci pencarian atau reset filter untuk melihat semua catatan.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E4DA] bg-[#FAF9F5] text-xs font-medium text-[#536058]">
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Transaksi</th>
                    <th className="py-3 px-4">Kategori & Metode</th>
                    <th className="py-3 px-4 text-right">Nominal</th>
                    <th className="py-3 px-4 text-right">Saldo Setelah</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE3] text-sm">
                  {filtered.map((tx) => {
                    const isIncome = tx.type === TransactionType.INCOME;
                    const isExpense = tx.type === TransactionType.EXPENSE;
                    const isDeposit = tx.type === TransactionType.SAVING_DEPOSIT;
                    return (
                      <tr key={tx.id} className="hover:bg-[#FAF9F5] transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap text-xs text-[#536058] tabular-nums">
                          {formatDateID(tx.date)}
                        </td>
                        <td className="py-3 px-4 max-w-[240px]">
                          <p className="font-medium text-[#1F2A24] truncate">{tx.title}</p>
                          {tx.note && tx.note !== tx.title && (
                            <p className="text-xs text-[#76837B] truncate">{tx.note}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#536058]">
                          <span className="font-medium text-[#1F2A24]">{tx.category}</span>
                          <span className="text-[#76837B]">
                            {' '}
                            · {tx.paymentMethod || getTransactionTypeLabel(tx.type)}
                          </span>
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            isIncome
                              ? 'text-[#2D6A4F]'
                              : isExpense
                                ? 'text-[#B84233]'
                                : 'text-[#1F2A24]'
                          }`}
                        >
                          {isIncome ? '+' : isExpense ? '-' : isDeposit ? '→ ' : '← '}
                          {formatRupiah(tx.amount)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <p className="font-mono text-xs font-semibold text-[#1F2A24] tabular-nums">
                            {formatRupiah(tx.balanceAfterTotal)}
                          </p>
                          <p className="text-[11px] text-[#76837B] tabular-nums">
                            Utama {formatRupiah(tx.balanceAfterMain)}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              aria-label="Edit transaksi"
                              className="p-2 rounded-lg text-[#76837B] hover:text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTransaction(tx)}
                              aria-label="Hapus transaksi"
                              className="p-2 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden divide-y divide-[#EFECE3]">
              {filtered.map((tx) => {
                const isIncome = tx.type === TransactionType.INCOME;
                const isExpense = tx.type === TransactionType.EXPENSE;
                const isDeposit = tx.type === TransactionType.SAVING_DEPOSIT;
                return (
                  <div key={tx.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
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
                          <p className="text-xs text-[#76837B]">
                            {formatDateID(tx.date)} · {tx.category}
                          </p>
                        </div>
                      </div>
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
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
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#76837B] pl-12">
                      <span className="tabular-nums">
                        Saldo total: {formatRupiah(tx.balanceAfterTotal)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="p-1.5 rounded-lg hover:text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
                          aria-label="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          className="p-1.5 rounded-lg hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                          aria-label="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
