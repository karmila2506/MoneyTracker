import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  PAYMENT_METHODS,
  SavingsGoalSummary,
  SCHEMA_LIMITS,
  TransactionFormInput,
  TransactionRecord,
  TransactionType,
} from '../types';
import { formatInputDigits, formatRupiah, getTodayISO, parseNumericInput } from '../utils/format';

interface TransactionModalProps {
  open: boolean;
  initialType: TransactionType;
  editingTransaction?: TransactionRecord | null;
  prefill?: Partial<TransactionFormInput> | null;
  incomeCategories: string[];
  expenseCategories: string[];
  savingsGoals: SavingsGoalSummary[];
  availableMainBalance: number;
  availableKknBalance: number;
  onClose: () => void;
  onSubmit: (input: TransactionFormInput, editingId?: string) => Promise<void>;
}

const QUICK_AMOUNTS = [10000, 15000, 25000, 50000, 100000, 300000];

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  initialType,
  editingTransaction,
  prefill,
  incomeCategories,
  expenseCategories,
  savingsGoals,
  availableMainBalance,
  availableKknBalance,
  onClose,
  onSubmit,
}) => {
  const [type, setType] = useState<TransactionType>(initialType);
  const [date, setDate] = useState(getTodayISO());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTransaction) {
      setType(editingTransaction.type);
      setDate(editingTransaction.date);
      setTitle(editingTransaction.title);
      setCategory(editingTransaction.category);
      setAmountRaw(formatInputDigits(String(editingTransaction.amount)));
      setPaymentMethod(editingTransaction.paymentMethod || PAYMENT_METHODS[0]);
      setNote(editingTransaction.note || '');
      return;
    }

    const nextType = prefill?.type ?? initialType;
    setType(nextType);
    setDate(prefill?.date ?? getTodayISO());
    setTitle(prefill?.title ?? '');
    setAmountRaw(prefill?.amount ? formatInputDigits(String(prefill.amount)) : '');
    setPaymentMethod(prefill?.paymentMethod ?? PAYMENT_METHODS[0]);
    setNote(prefill?.note ?? '');

    if (prefill?.category) {
      setCategory(prefill.category);
    } else if (nextType === TransactionType.INCOME) {
      setCategory(incomeCategories[0] ?? 'Uang jajan dari orang tua');
    } else if (nextType === TransactionType.EXPENSE) {
      setCategory(expenseCategories[0] ?? 'Makan siang');
    } else {
      setCategory(savingsGoals[0]?.name ?? 'Tabungan KKN');
    }
  }, [open, initialType, editingTransaction, prefill, incomeCategories, expenseCategories, savingsGoals]);

  if (!open) return null;

  const isExpense = type === TransactionType.EXPENSE;
  const isIncome = type === TransactionType.INCOME;
  const isDeposit = type === TransactionType.SAVING_DEPOSIT;
  const isWithdraw = type === TransactionType.SAVING_WITHDRAW;
  const isSaving = isDeposit || isWithdraw;

  const savingGoalNames = Array.from(
    new Set([
      ...savingsGoals.map((g) => g.name),
      ...(category && isSaving ? [category] : []),
    ])
  );
  if (savingGoalNames.length === 0) {
    savingGoalNames.push('Tabungan Umum');
  }

  const selectedGoalSummary = savingsGoals.find((g) => g.name === category);
  const selectedGoalBalance = selectedGoalSummary?.savedAmount ?? availableKknBalance;

  const categoryOptions = isIncome ? incomeCategories : isExpense ? expenseCategories : savingGoalNames;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setError('');
    if (nextType === TransactionType.INCOME) {
      setCategory(incomeCategories[0] ?? 'Uang jajan dari orang tua');
    } else if (nextType === TransactionType.EXPENSE) {
      setCategory(expenseCategories[0] ?? 'Makan siang');
    } else {
      setCategory(savingsGoals[0]?.name ?? 'Tabungan Umum');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const amount = parseNumericInput(amountRaw);
    if (!date || !SCHEMA_LIMITS.DATE_PATTERN.test(date)) {
      setError('Tanggal transaksi wajib diisi dengan benar.');
      return;
    }
    if (!amount || amount <= 0) {
      setError('Jumlah uang harus lebih dari Rp0.');
      return;
    }
    if (amount > SCHEMA_LIMITS.MAX_AMOUNT) {
      setError('Jumlah uang melebihi batas maksimum.');
      return;
    }

    const cleanCategory = (category.trim() || (isSaving ? (savingsGoals[0]?.name ?? 'Tabungan Umum') : '')).slice(
      0,
      SCHEMA_LIMITS.MAX_CATEGORY_LEN
    );
    const cleanTitle =
      title.trim() ||
      (isIncome
        ? cleanCategory
        : isDeposit
          ? `Setor ${cleanCategory}`
          : isWithdraw
            ? `Tarik ${cleanCategory}`
            : '');
    if (!cleanTitle) {
      setError('Nama pengeluaran wajib diisi.');
      return;
    }

    // Soft check only for new saving withdraw exceeding chosen goal balance
    if (isWithdraw && !editingTransaction && amount > selectedGoalBalance) {
      setError(`Saldo "${cleanCategory}" tidak cukup (${formatRupiah(selectedGoalBalance)}).`);
      return;
    }

    if (isDeposit && !editingTransaction && amount > availableMainBalance) {
      setError(
        `Saldo utama tersedia tidak cukup (${formatRupiah(availableMainBalance)}). Catat pemasukan terlebih dahulu atau sesuaikan nominal.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          type,
          date,
          title: cleanTitle.slice(0, SCHEMA_LIMITS.MAX_TITLE_LEN),
          category: cleanCategory,
          amount,
          paymentMethod: isExpense ? paymentMethod : isSaving ? 'Transfer internal' : '',
          note: note.trim().slice(0, SCHEMA_LIMITS.MAX_NOTE_LEN),
        },
        editingTransaction?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2A24]/40 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-lg bg-white border border-[#E7E4DA] rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col">
        {/* Grab handle on mobile */}
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D5D1C5] mx-auto mt-3" />

        <div className="px-6 pt-4 sm:pt-6 pb-4 border-b border-[#E7E4DA] flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#1F2A24]">
            {editingTransaction
              ? 'Edit Transaksi'
              : isIncome
                ? 'Catat Pemasukan'
                : isExpense
                  ? 'Catat Pengeluaran'
                  : isDeposit
                    ? 'Setor Tabungan'
                    : 'Tarik Tabungan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir"
            className="p-2 -mr-2 rounded-xl text-[#76837B] hover:text-[#1F2A24] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#F4F1EA] rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeChange(TransactionType.INCOME)}
              className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isIncome ? 'bg-white text-[#2D6A4F] shadow-xs' : 'text-[#536058] hover:text-[#1F2A24]'
              }`}
            >
              Pemasukan
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange(TransactionType.EXPENSE)}
              className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isExpense ? 'bg-white text-[#B84233] shadow-xs' : 'text-[#536058] hover:text-[#1F2A24]'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange(TransactionType.SAVING_DEPOSIT)}
              className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isDeposit ? 'bg-white text-[#2D6A4F] shadow-xs' : 'text-[#536058] hover:text-[#1F2A24]'
              }`}
            >
              Setor Tabungan
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange(TransactionType.SAVING_WITHDRAW)}
              className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isWithdraw ? 'bg-white text-[#A16207] shadow-xs' : 'text-[#536058] hover:text-[#1F2A24]'
              }`}
            >
              Tarik Tabungan
            </button>
          </div>

          {isSaving && (
            <div className="p-3 rounded-xl bg-[#F3F8F5] border border-[#D4E4DA] text-xs text-[#255741] leading-relaxed">
              {isDeposit
                ? `Transfer internal dari Saldo Utama (${formatRupiah(availableMainBalance)}) ke ${category || 'pos tabungan'}. Tidak dihitung sebagai pengeluaran konsumsi.`
                : `Transfer internal dari ${category || 'pos tabungan'} (${formatRupiah(selectedGoalBalance)}) kembali ke Saldo Utama.`}
            </div>
          )}

          {/* Amount */}
          <div>
            <label htmlFor="tx-amount" className="block text-xs font-medium text-[#536058] mb-1.5">
              Jumlah uang (Rupiah)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#76837B]">
                Rp
              </span>
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                value={amountRaw}
                onChange={(e) => setAmountRaw(formatInputDigits(e.target.value))}
                placeholder="0"
                className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] text-lg font-mono font-semibold text-[#1F2A24] tabular-nums focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-colors"
                required
              />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountRaw(formatInputDigits(String(amt)))}
                  className="px-2.5 py-1 rounded-lg border border-[#E7E4DA] text-xs font-medium text-[#536058] hover:border-[#2D6A4F] hover:text-[#2D6A4F] hover:bg-[#F3F8F5] transition-colors cursor-pointer tabular-nums"
                >
                  {formatRupiah(amt)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-[#536058] mb-1.5">
                {isIncome ? 'Tanggal pemasukan' : 'Tanggal transaksi'}
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                required
              />
            </div>

            <div>
              <label htmlFor="tx-category" className="block text-xs font-medium text-[#536058] mb-1.5">
                {isIncome ? 'Sumber pemasukan' : isSaving ? 'Pos tabungan' : 'Kategori'}
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tx-title" className="block text-xs font-medium text-[#536058] mb-1.5">
              {isExpense
                ? 'Nama pengeluaran'
                : isIncome
                  ? 'Judul / ringkasan pemasukan'
                  : 'Keterangan transfer'}
            </label>
            <input
              id="tx-title"
              type="text"
              value={title}
              maxLength={SCHEMA_LIMITS.MAX_TITLE_LEN}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isExpense
                  ? 'Contoh: Nasi padang kantin'
                  : isIncome
                    ? 'Contoh: Uang jajan periode awal bulan'
                    : isDeposit
                      ? 'Contoh: Sisihkan dari uang jajan'
                      : 'Contoh: Keperluan mendadak'
              }
              required={isExpense}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>

          {isExpense && (
            <div>
              <label htmlFor="tx-method" className="block text-xs font-medium text-[#536058] mb-1.5">
                Metode pembayaran
              </label>
              <select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="tx-note" className="block text-xs font-medium text-[#536058] mb-1.5">
              Keterangan tambahan (opsional)
            </label>
            <textarea
              id="tx-note"
              rows={2}
              value={note}
              maxLength={SCHEMA_LIMITS.MAX_NOTE_LEN}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan tambahan jika diperlukan..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F] resize-none"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233]">
              {error}
            </div>
          )}

          <div className="pt-2 pb-safe flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[46px] rounded-xl border border-[#E7E4DA] text-sm font-medium text-[#536058] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`flex-[2] min-h-[46px] rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 ${
                isExpense
                  ? 'bg-[#B84233] hover:bg-[#9E3629]'
                  : 'bg-[#2D6A4F] hover:bg-[#255741]'
              }`}
            >
              {submitting ? 'Menyimpan...' : editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
