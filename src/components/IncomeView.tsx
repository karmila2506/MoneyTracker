import React, { useState } from 'react';
import { ArrowDownLeft, CalendarCheck, Pencil, Trash2 } from 'lucide-react';
import {
  ALLOWANCE_PERIOD_LABELS,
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

interface IncomeViewProps {
  profile: UserProfile;
  incomeTransactions: TransactionRecord[];
  monthIncome: number;
  totalIncome: number;
  onAddIncome: (input: TransactionFormInput) => Promise<void>;
  onConfirmAllowance: () => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (tx: TransactionRecord) => void;
}

export const IncomeView: React.FC<IncomeViewProps> = ({
  profile,
  incomeTransactions,
  monthIncome,
  totalIncome,
  onAddIncome,
  onConfirmAllowance,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState(
    profile.incomeCategories[0] ?? 'Uang jajan dari orang tua'
  );
  const [amountRaw, setAmountRaw] = useState('');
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
      setError('Tanggal pemasukan wajib diisi.');
      return;
    }
    if (!amount || amount <= 0) {
      setError('Jumlah uang harus lebih besar dari Rp0.');
      return;
    }

    setSaving(true);
    try {
      await onAddIncome({
        type: TransactionType.INCOME,
        date,
        title: (note.trim() || category).slice(0, SCHEMA_LIMITS.MAX_TITLE_LEN),
        category,
        amount,
        paymentMethod: '',
        note: note.trim().slice(0, SCHEMA_LIMITS.MAX_NOTE_LEN),
      });
      setAmountRaw('');
      setNote('');
      setSuccess(`Pemasukan ${formatRupiah(amount)} berhasil disimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pemasukan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight">
            Pemasukan
          </h1>
          <p className="text-sm text-[#536058]">
            Catat uang jajan, hadiah, pendapatan usaha, atau pemasukan lainnya.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#536058]">
          <span>
            Bulan ini:{' '}
            <strong className="font-mono text-[#2D6A4F] tabular-nums">
              {formatRupiah(monthIncome)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Total:{' '}
            <strong className="font-mono text-[#1F2A24] tabular-nums">
              {formatRupiah(totalIncome)}
            </strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Pemasukan */}
        <div className="lg:col-span-5 space-y-4">
          <section className="bg-[#F4F1EA] border border-[#E7E4DA] rounded-2xl p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#E7E4DA] text-[#2D6A4F] flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="space-y-2 flex-1 min-w-0">
              <div>
                <p className="text-sm font-semibold text-[#1F2A24]">
                  Uang jajan rutin ({formatRupiah(profile.allowanceAmount)})
                </p>
                <p className="text-xs text-[#536058] leading-relaxed">
                  Jadwal {ALLOWANCE_PERIOD_LABELS[profile.allowancePeriod].toLowerCase()}. Tidak
                  ditambahkan otomatis sebelum kamu mengonfirmasi.
                </p>
              </div>
              <button
                type="button"
                onClick={onConfirmAllowance}
                disabled={profile.allowanceAmount <= 0}
                className="px-4 py-2 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] transition-colors cursor-pointer disabled:opacity-50"
              >
                Konfirmasi penerimaan
              </button>
            </div>
          </section>

          <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-base font-semibold text-[#1F2A24] mb-4">
              Formulir pemasukan
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="inc-date" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Tanggal pemasukan
                </label>
                <input
                  id="inc-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              <div>
                <label htmlFor="inc-cat" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Sumber pemasukan
                </label>
                <select
                  id="inc-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                >
                  {profile.incomeCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="inc-amount" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Jumlah uang (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#76837B]">
                    Rp
                  </span>
                  <input
                    id="inc-amount"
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
                  {[50000, 100000, 150000, 300000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmountRaw(formatInputDigits(String(val)))}
                      className="px-2.5 py-1 rounded-lg border border-[#E7E4DA] text-xs font-medium text-[#536058] hover:border-[#2D6A4F] hover:text-[#2D6A4F] cursor-pointer tabular-nums"
                    >
                      {formatRupiah(val)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="inc-note" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Keterangan
                </label>
                <textarea
                  id="inc-note"
                  rows={2}
                  maxLength={SCHEMA_LIMITS.MAX_NOTE_LEN}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Transfer dari orang tua untuk 2 minggu"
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
                className="w-full min-h-[46px] rounded-xl bg-[#2D6A4F] text-white text-sm font-semibold hover:bg-[#255741] transition-colors cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan pemasukan'}
              </button>
            </form>
          </section>
        </div>

        {/* Income History List */}
        <section className="lg:col-span-7 bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#1F2A24]">
              Daftar pemasukan
            </h2>
            <span className="text-xs text-[#76837B] tabular-nums">
              {incomeTransactions.length} catatan
            </span>
          </div>

          {incomeTransactions.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[#536058]">Belum ada pemasukan</p>
              <p className="text-xs text-[#76837B] mt-1">
                Gunakan formulir di samping atau tombol konfirmasi uang jajan rutin.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE3]">
              {incomeTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#EAF2ED] text-[#2D6A4F] flex items-center justify-center shrink-0">
                      <ArrowDownLeft className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1F2A24] truncate">{tx.title}</p>
                      <p className="text-xs text-[#76837B] truncate">
                        {formatDateID(tx.date)} · {tx.category}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-semibold text-[#2D6A4F] tabular-nums">
                      +{formatRupiah(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label="Edit pemasukan"
                      className="p-2 rounded-lg text-[#76837B] hover:text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      aria-label="Hapus pemasukan"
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
