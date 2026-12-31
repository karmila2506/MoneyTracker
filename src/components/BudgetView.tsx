import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, Pencil, Trash2, X } from 'lucide-react';
import { BudgetSummaryItem } from '../types';
import {
  formatInputDigits,
  formatMonthLabelID,
  formatRupiah,
  getCurrentMonthKey,
  parseNumericInput,
} from '../utils/format';

interface BudgetViewProps {
  budgetSummaries: BudgetSummaryItem[];
  totalBudgetLimit: number;
  totalBudgetSpent: number;
  remainingBudget: number;
  onSaveBudget: (category: string, limitAmount: number) => Promise<void>;
  onDeleteBudget: (budgetId: string, category: string) => void;
}

export const BudgetView: React.FC<BudgetViewProps> = ({
  budgetSummaries,
  totalBudgetLimit,
  totalBudgetSpent,
  remainingBudget,
  onSaveBudget,
  onDeleteBudget,
}) => {
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const monthLabel = formatMonthLabelID(getCurrentMonthKey());
  const overallPercent =
    totalBudgetLimit > 0 ? Math.min(100, Math.round((totalBudgetSpent / totalBudgetLimit) * 100)) : 0;

  const startEdit = (item: BudgetSummaryItem) => {
    setError('');
    setEditingCategory(item.category);
    setLimitInput(item.limit > 0 ? formatInputDigits(String(item.limit)) : '');
  };

  const handleSave = async (category: string) => {
    setError('');
    const parsed = parseNumericInput(limitInput);
    if (parsed < 0) {
      setError('Batas anggaran tidak boleh negatif.');
      return;
    }
    setSaving(true);
    try {
      await onSaveBudget(category, parsed);
      setEditingCategory(null);
      setLimitInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan anggaran.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight">
          Anggaran Bulanan
        </h1>
        <p className="text-sm text-[#536058]">
          Atur batas pengeluaran tiap kategori untuk {monthLabel}. Peringatan otomatis muncul di
          80% dan saat terlampaui.
        </p>
      </div>

      {/* Summary card */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="space-y-1">
            <p className="text-xs text-[#76837B]">Total anggaran diatur</p>
            <p className="font-mono text-xl font-bold text-[#1F2A24] tabular-nums">
              {formatRupiah(totalBudgetLimit)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#76837B]">Terpakai bulan ini</p>
            <p className="font-mono text-xl font-bold text-[#1F2A24] tabular-nums">
              {formatRupiah(totalBudgetSpent)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#76837B]">Sisa anggaran</p>
            <p
              className={`font-mono text-xl font-bold tabular-nums ${
                totalBudgetLimit > 0 && remainingBudget < 0 ? 'text-[#B84233]' : 'text-[#2D6A4F]'
              }`}
            >
              {formatRupiah(remainingBudget)}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="w-full h-2.5 rounded-full bg-[#EFECE3] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                totalBudgetLimit > 0 && totalBudgetSpent > totalBudgetLimit
                  ? 'bg-[#B84233]'
                  : totalBudgetLimit > 0 && overallPercent >= 80
                    ? 'bg-[#A16207]'
                    : 'bg-[#2D6A4F]'
              }`}
              style={{ width: `${overallPercent}%` }}
            />
          </div>
          <p className="text-xs text-[#76837B]">
            {totalBudgetLimit > 0
              ? `${overallPercent}% dari total anggaran bulan ini sudah digunakan`
              : 'Belum ada batas anggaran kategori yang ditentukan. Klik "Atur batas" di bawah.'}
          </p>
        </div>
      </section>

      {error && (
        <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233]">
          {error}
        </div>
      )}

      {/* Category Budgets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {budgetSummaries.map((item) => {
          const isEditing = editingCategory === item.category;
          const barWidth = item.limit > 0 ? Math.min(100, item.percentUsed) : 0;

          return (
            <div
              key={item.category}
              className={`bg-white border rounded-2xl p-5 flex flex-col gap-3.5 ${
                item.status === 'exceeded'
                  ? 'border-[#E6B9B2]'
                  : item.status === 'warning'
                    ? 'border-[#EAD696]'
                    : 'border-[#E7E4DA]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#1F2A24] truncate">{item.category}</h2>
                  <p className="text-xs text-[#76837B] mt-0.5 tabular-nums">
                    Terpakai {formatRupiah(item.spent)}
                    {item.limit > 0 ? ` dari ${formatRupiah(item.limit)}` : ' · Belum dibatasi'}
                  </p>
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E7E4DA] text-xs font-medium text-[#536058] hover:border-[#2D6A4F] hover:text-[#2D6A4F] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      {item.limit > 0 ? 'Ubah' : 'Atur batas'}
                    </button>
                    {item.id && item.limit > 0 && (
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(item.id, item.category)}
                        aria-label={`Hapus anggaran ${item.category}`}
                        className="p-1.5 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {isEditing ? (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#76837B]">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      value={limitInput}
                      onChange={(e) => setLimitInput(formatInputDigits(e.target.value))}
                      placeholder="Misal 150.000"
                      className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#2D6A4F] bg-[#FAF9F5] font-mono text-sm font-semibold text-[#1F2A24] tabular-nums focus:outline-none focus:bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(item.category)}
                    aria-label="Simpan batas"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center hover:bg-[#255741] cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    aria-label="Batal ubah"
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E4DA] text-[#536058] flex items-center justify-center hover:bg-[#F4F1EA] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="w-full h-2 rounded-full bg-[#F4F1EA] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.status === 'exceeded'
                          ? 'bg-[#B84233]'
                          : item.status === 'warning'
                            ? 'bg-[#A16207]'
                            : 'bg-[#2D6A4F]'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    {item.limit > 0 ? (
                      <>
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            item.status === 'exceeded'
                              ? 'text-[#B84233]'
                              : item.status === 'warning'
                                ? 'text-[#A16207]'
                                : 'text-[#2D6A4F]'
                          }`}
                        >
                          {item.status === 'exceeded' ? (
                            <>
                              <AlertCircle className="w-3.5 h-3.5" />
                              Anggaran terlampaui ({item.percentUsed}%)
                            </>
                          ) : item.status === 'warning' ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Hampir habis ({item.percentUsed}%)
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Aman ({item.percentUsed}%)
                            </>
                          )}
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            item.remaining < 0 ? 'text-[#B84233]' : 'text-[#1F2A24]'
                          }`}
                        >
                          {item.remaining < 0
                            ? `Lebih ${formatRupiah(Math.abs(item.remaining))}`
                            : `Sisa ${formatRupiah(item.remaining)}`}
                        </span>
                      </>
                    ) : (
                      <span className="text-[#76837B]">
                        Klik &ldquo;Atur batas&rdquo; untuk memantau peringatan kategori ini.
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
