import React, { useState } from 'react';
import { ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import {
  PAYMENT_METHODS,
  SCHEMA_LIMITS,
  TransactionFormInput,
  TransactionRecord,
  TransactionType,
  UserProfile,
} from '../types';
import {
  formatDateID,
  formatInputDigits,
  formatRupiah,
  getTodayISO,
  parseNumericInput,
} from '../utils/format';

interface ExpenseViewProps {
  profile: UserProfile;
  expenseTransactions: TransactionRecord[];
  monthExpense: number;
  mainBalance: number;
  onAddExpense: (input: TransactionFormInput) => Promise<void>;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (tx: TransactionRecord) => void;
}

export const ExpenseView: React.FC<ExpenseViewProps> = ({
  profile,
  expenseTransactions,
  monthExpense,
  mainBalance,
  onAddExpense,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [date, setDate] = useState(getTodayISO());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(profile.expenseCategories[0] ?? 'Makan siang');
  const [amountRaw, setAmountRaw] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const amount = parseNumericInput(amountRaw);
    if (!date || !SCHEMA_LIMITS.DATE_PATTERN.test(date)) {
      setError('Tanggal transaksi wajib diisi.');
      return;
    }
    if (!title.trim()) {
      setError('Nama pengeluaran wajib diisi.');
      return;
    }
    if (!amount || amount <= 0) {
      setError('Jumlah uang harus lebih besar dari Rp0.');
      return;
    }

    setSaving(true);
    try {
      await onAddExpense({
        type: TransactionType.EXPENSE,
        date,
        title: title.trim().slice(0, SCHEMA_LIMITS.MAX_TITLE_LEN),
        category,
        amount,
        paymentMethod,
        note: note.trim().slice(0, SCHEMA_LIMITS.MAX_NOTE_LEN),
      });
      setTitle('');
      setAmountRaw('');
      setNote('');
      setSuccess(`Pengeluaran ${formatRupiah(amount)} tersimpan. Saldo otomatis diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight">
            Pengeluaran
          </h1>
          <p className="text-sm text-[#536058]">
            Catat setiap pengeluaran harian agar saldo dan anggaran selalu terkontrol.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#536058]">
          <span>
            Saldo utama:{' '}
            <strong className="font-mono text-[#2D6A4F] tabular-nums">
              {formatRupiah(mainBalance)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Bulan ini:{' '}
            <strong className="font-mono text-[#B84233] tabular-nums">
              {formatRupiah(monthExpense)}
            </strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[#1F2A24] mb-4">
            Formulir pengeluaran
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-date" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Tanggal transaksi
                </label>
                <input
                  id="exp-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              <div>
                <label htmlFor="exp-method" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Metode bayar
                </label>
                <select
                  id="exp-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="exp-title" className="block text-xs font-medium text-[#536058] mb-1.5">
                Nama pengeluaran
              </label>
              <input
                id="exp-title"
                type="text"
                maxLength={SCHEMA_LIMITS.MAX_TITLE_LEN}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Nasi ayam geprek kantin"
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div>
              <label htmlFor="exp-cat" className="block text-xs font-medium text-[#536058] mb-1.5">
                Kategori
              </label>
              <select
                id="exp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              >
                {profile.expenseCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="exp-amount" className="block text-xs font-medium text-[#536058] mb-1.5">
                Jumlah uang (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#76837B]">
                  Rp
                </span>
                <input
                  id="exp-amount"
                  type="text"
                  inputMode="numeric"
                  value={amountRaw}
                  onChange={(e) => setAmountRaw(formatInputDigits(e.target.value))}
                  placeholder="0"
                  required
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] font-mono text-base font-semibold text-[#1F2A24] tabular-nums focus:outline-none focus:border-[#2D6A4F] focus:bg-white"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[5000, 10000, 15000, 20000, 50000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountRaw(formatInputDigits(String(val)))}
                    className="px-2.5 py-1 rounded-lg border border-[#E7E4DA] text-xs font-medium text-[#536058] hover:border-[#B84233] hover:text-[#B84233] cursor-pointer tabular-nums"
                  >
                    {formatRupiah(val)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="exp-note" className="block text-xs font-medium text-[#536058] mb-1.5">
                Keterangan tambahan (opsional)
              </label>
              <textarea
                id="exp-note"
                rows={2}
                maxLength={SCHEMA_LIMITS.MAX_NOTE_LEN}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Beli bareng teman kelas"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F] resize-none"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233]">
                {error}
              </div>
            )}
            {success && (
              <div className="p-3 rounded-xl bg-[#EAF2ED] border border-[#CBE0D2] text-xs text-[#255741]">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[46px] rounded-xl bg-[#B84233] text-white text-sm font-semibold hover:bg-[#9E3629] transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan pengeluaran'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#1F2A24]">
              Daftar pengeluaran
            </h2>
            <span className="text-xs text-[#76837B] tabular-nums">
              {expenseTransactions.length} catatan
            </span>
          </div>

          {expenseTransactions.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[#536058]">Belum ada pengeluaran</p>
              <p className="text-xs text-[#76837B] mt-1">
                Catat makan siang, bensin, atau kebutuhan kuliah melalui formulir di samping.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE3]">
              {expenseTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FDF2F0] text-[#B84233] flex items-center justify-center shrink-0">
                      <ArrowUpRight className="w-4 h-4" />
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
                    <span className="font-mono text-sm font-semibold text-[#B84233] tabular-nums">
                      -{formatRupiah(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label="Edit pengeluaran"
                      className="p-2 rounded-lg text-[#76837B] hover:text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      aria-label="Hapus pengeluaran"
                      className="p-2 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
