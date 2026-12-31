import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  HandCoins,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DebtFormInput, DebtRecord, DebtStatus, DebtType, SCHEMA_LIMITS } from '../types';
import { exportDebtsToCsv, exportDebtsToExcel } from '../utils/export';
import {
  formatDateID,
  formatInputDigits,
  formatRupiah,
  getTodayISO,
  parseNumericInput,
} from '../utils/format';

interface DebtsViewProps {
  debts: DebtRecord[];
  onCreateDebt: (input: DebtFormInput) => Promise<void>;
  onEditDebt: (id: string, input: DebtFormInput) => Promise<void>;
  onRecordPayment: (
    debt: DebtRecord,
    paymentAmount: number,
    syncToMainBalance: boolean
  ) => Promise<void>;
  onDeleteDebt: (debt: DebtRecord) => void;
}

type TypeFilter = 'all' | 'payable' | 'receivable';
type StatusFilter = 'all' | 'active' | 'paid';

export const DebtsView: React.FC<DebtsViewProps> = ({
  debts,
  onCreateDebt,
  onEditDebt,
  onRecordPayment,
  onDeleteDebt,
}) => {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  // Form modal (Create / Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DebtRecord | null>(null);
  const [debtType, setDebtType] = useState<DebtType>(DebtType.PAYABLE);
  const [personName, setPersonName] = useState('');
  const [title, setTitle] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Payment modal
  const [payingDebt, setPayingDebt] = useState<DebtRecord | null>(null);
  const [payAmountRaw, setPayAmountRaw] = useState('');
  const [syncToBalance, setSyncToBalance] = useState(true);
  const [payError, setPayError] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  const today = getTodayISO();

  const summary = useMemo(() => {
    let remainingPayable = 0;
    let remainingReceivable = 0;
    let overdueCount = 0;
    let activePayableCount = 0;
    let activeReceivableCount = 0;

    for (const d of debts) {
      const remaining = Math.max(0, d.amount - d.paidAmount);
      if (d.status !== DebtStatus.PAID && remaining > 0) {
        if (d.type === DebtType.PAYABLE) {
          remainingPayable += remaining;
          activePayableCount += 1;
        } else {
          remainingReceivable += remaining;
          activeReceivableCount += 1;
        }
        if (d.dueDate && d.dueDate < today) {
          overdueCount += 1;
        }
      }
    }

    return {
      remainingPayable,
      remainingReceivable,
      netPosition: remainingReceivable - remainingPayable,
      overdueCount,
      activePayableCount,
      activeReceivableCount,
    };
  }, [debts, today]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...debts]
      .filter((d) => {
        if (typeFilter === 'payable' && d.type !== DebtType.PAYABLE) return false;
        if (typeFilter === 'receivable' && d.type !== DebtType.RECEIVABLE) return false;
        if (statusFilter === 'active' && d.status === DebtStatus.PAID) return false;
        if (statusFilter === 'paid' && d.status !== DebtStatus.PAID) return false;
        if (q) {
          const hay = `${d.personName} ${d.title} ${d.note}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Active first, then overdue/nearest dueDate, then newest
        if ((a.status === DebtStatus.PAID) !== (b.status === DebtStatus.PAID)) {
          return a.status === DebtStatus.PAID ? 1 : -1;
        }
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAtMs - a.createdAtMs;
      });
  }, [debts, typeFilter, statusFilter, search]);

  const openCreateModal = (initialType: DebtType = DebtType.PAYABLE) => {
    setEditing(null);
    setDebtType(initialType);
    setPersonName('');
    setTitle('');
    setAmountRaw('');
    setDate(getTodayISO());
    setDueDate('');
    setNote('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (d: DebtRecord) => {
    setEditing(d);
    setDebtType(d.type);
    setPersonName(d.personName);
    setTitle(d.title);
    setAmountRaw(formatInputDigits(String(d.amount)));
    setDate(d.date);
    setDueDate(d.dueDate);
    setNote(d.note);
    setFormError('');
    setFormOpen(true);
  };

  const openPaymentModal = (d: DebtRecord) => {
    const remaining = Math.max(0, d.amount - d.paidAmount);
    setPayingDebt(d);
    setPayAmountRaw(formatInputDigits(String(remaining)));
    setSyncToBalance(true);
    setPayError('');
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const amount = parseNumericInput(amountRaw);
    if (!personName.trim()) {
      setFormError('Nama orang / pihak wajib diisi.');
      return;
    }
    if (!title.trim()) {
      setFormError('Keperluan wajib diisi.');
      return;
    }
    if (!amount || amount <= 0) {
      setFormError('Nominal harus lebih besar dari Rp0.');
      return;
    }
    if (editing && amount < editing.paidAmount) {
      setFormError(
        `Nominal tidak boleh lebih kecil dari jumlah yang sudah dibayar (${formatRupiah(editing.paidAmount)}).`
      );
      return;
    }
    if (!date || !SCHEMA_LIMITS.DATE_PATTERN.test(date)) {
      setFormError('Tanggal pencatatan tidak valid.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: DebtFormInput = {
        type: debtType,
        personName: personName.trim().slice(0, SCHEMA_LIMITS.MAX_PERSON_NAME_LEN),
        title: title.trim().slice(0, SCHEMA_LIMITS.MAX_TITLE_LEN),
        amount,
        paidAmount: editing ? editing.paidAmount : 0,
        date,
        dueDate: dueDate.trim(),
        note: note.trim().slice(0, SCHEMA_LIMITS.MAX_NOTE_LEN),
      };
      if (editing) {
        await onEditDebt(editing.id, payload);
      } else {
        await onCreateDebt(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebt) return;
    setPayError('');

    const remaining = Math.max(0, payingDebt.amount - payingDebt.paidAmount);
    const payAmt = parseNumericInput(payAmountRaw);
    if (!payAmt || payAmt <= 0) {
      setPayError('Nominal pembayaran harus lebih besar dari Rp0.');
      return;
    }
    if (payAmt > remaining) {
      setPayError(`Nominal melebihi sisa tagihan (${formatRupiah(remaining)}).`);
      return;
    }

    setPaySubmitting(true);
    try {
      await onRecordPayment(payingDebt, payAmt, syncToBalance);
      setPayingDebt(null);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    } finally {
      setPaySubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight">
            Hutang & Piutang
          </h1>
          <p className="text-sm text-[#536058]">
            Catat uang yang kamu pinjam (hutang) maupun uangmu yang dipinjam teman (piutang),
            lengkap dengan cicilan dan tanggal jatuh tempo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal(DebtType.PAYABLE)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah catatan
          </button>
          <button
            type="button"
            onClick={() => exportDebtsToExcel(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E7E4DA] bg-white text-xs font-semibold text-[#1F2A24] hover:bg-[#F4F1EA] cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => exportDebtsToCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E7E4DA] bg-white text-xs font-semibold text-[#1F2A24] hover:bg-[#F4F1EA] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#76837B]">Sisa hutang saya</p>
          <p className="font-mono text-2xl font-bold text-[#B84233] tabular-nums">
            {formatRupiah(summary.remainingPayable)}
          </p>
          <p className="text-xs text-[#536058]">{summary.activePayableCount} catatan aktif</p>
        </div>
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#76837B]">Sisa piutang (dipinjam teman)</p>
          <p className="font-mono text-2xl font-bold text-[#2D6A4F] tabular-nums">
            {formatRupiah(summary.remainingReceivable)}
          </p>
          <p className="text-xs text-[#536058]">{summary.activeReceivableCount} catatan aktif</p>
        </div>
        <div className="bg-white border border-[#E7E4DA] rounded-2xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-[#76837B]">Selisih bersih (Piutang − Hutang)</p>
          <p
            className={`font-mono text-2xl font-bold tabular-nums ${
              summary.netPosition < 0 ? 'text-[#B84233]' : 'text-[#1F2A24]'
            }`}
          >
            {formatRupiah(summary.netPosition)}
          </p>
          <p className="text-xs text-[#536058]">
            {summary.overdueCount > 0
              ? `${summary.overdueCount} catatan melewati jatuh tempo`
              : 'Tidak ada yang lewat jatuh tempo'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-4 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#76837B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama orang, keperluan, atau catatan..."
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F4F1EA] rounded-xl">
            {(
              [
                ['all', 'Semua'],
                ['payable', 'Hutang saya'],
                ['receivable', 'Piutang'],
              ] as [TypeFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  typeFilter === key
                    ? 'bg-white text-[#2D6A4F] shadow-xs'
                    : 'text-[#536058] hover:text-[#1F2A24]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filter status pelunasan"
            className="min-h-[38px] px-3 rounded-xl border border-[#E7E4DA] bg-white text-xs font-medium text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
          >
            <option value="all">Semua status</option>
            <option value="active">Belum lunas</option>
            <option value="paid">Sudah lunas</option>
          </select>
        </div>
      </section>

      {/* Debt List */}
      {filtered.length === 0 ? (
        <section className="bg-white border border-[#E7E4DA] rounded-2xl py-14 px-6 text-center space-y-3">
          <HandCoins className="w-9 h-9 text-[#9BB0A3] mx-auto" />
          <p className="text-sm font-medium text-[#536058]">
            {debts.length === 0
              ? 'Belum ada catatan hutang atau piutang'
              : 'Tidak ada catatan yang sesuai filter'}
          </p>
          <p className="text-xs text-[#76837B] max-w-sm mx-auto">
            Catat pinjaman uang, patungan yang belum diganti teman, atau tagihan agar tidak lupa.
          </p>
          {debts.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => openCreateModal(DebtType.PAYABLE)}
                className="px-4 py-2 rounded-xl border border-[#F0DDD9] bg-[#FDF7F6] text-xs font-semibold text-[#B84233] hover:bg-[#FCECE9] cursor-pointer"
              >
                + Catat hutang saya
              </button>
              <button
                type="button"
                onClick={() => openCreateModal(DebtType.RECEIVABLE)}
                className="px-4 py-2 rounded-xl border border-[#DCE7DF] bg-[#F6FAF7] text-xs font-semibold text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
              >
                + Catat piutang
              </button>
            </div>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((d) => {
            const isPayable = d.type === DebtType.PAYABLE;
            const remaining = Math.max(0, d.amount - d.paidAmount);
            const isPaid = d.status === DebtStatus.PAID || remaining === 0;
            const percent = d.amount > 0 ? Math.min(100, Math.round((d.paidAmount / d.amount) * 100)) : 0;
            const isOverdue = !isPaid && d.dueDate !== '' && d.dueDate < today;
            const isDueToday = !isPaid && d.dueDate !== '' && d.dueDate === today;

            return (
              <article
                key={d.id}
                className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  isOverdue ? 'border-[#E6B9B2]' : 'border-[#E7E4DA]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#76837B]">
                        {isPayable ? 'Hutang saya ke' : 'Piutang dari'}{' '}
                        <span className="text-[#1F2A24] font-semibold">{d.personName}</span>
                      </p>
                      <h2 className="text-base font-semibold text-[#1F2A24] mt-0.5 truncate">
                        {d.title}
                      </h2>
                      <p className="text-xs text-[#76837B] mt-0.5">
                        Dicatat {formatDateID(d.date)}
                        {d.dueDate ? ` · Jatuh tempo ${formatDateID(d.dueDate)}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-base font-bold tabular-nums ${
                          isPaid
                            ? 'text-[#76837B]'
                            : isPayable
                              ? 'text-[#B84233]'
                              : 'text-[#2D6A4F]'
                        }`}
                      >
                        {formatRupiah(isPaid ? d.amount : remaining)}
                      </p>
                      <p className="text-[11px] text-[#76837B]">
                        {isPaid ? 'Total lunas' : `dari ${formatRupiah(d.amount)}`}
                      </p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1.5">
                    <div className="w-full h-2 rounded-full bg-[#F4F1EA] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isPaid ? 'bg-[#2D6A4F]' : isPayable ? 'bg-[#C96B5E]' : 'bg-[#2D6A4F]'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          isPaid
                            ? 'text-[#2D6A4F]'
                            : isOverdue
                              ? 'text-[#B84233]'
                              : isDueToday
                                ? 'text-[#A16207]'
                                : 'text-[#536058]'
                        }`}
                      >
                        {isPaid ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Lunas
                          </>
                        ) : isOverdue ? (
                          <>
                            <AlertCircle className="w-3.5 h-3.5" />
                            Lewat jatuh tempo
                          </>
                        ) : isDueToday ? (
                          <>
                            <Clock className="w-3.5 h-3.5" />
                            Jatuh tempo hari ini
                          </>
                        ) : d.status === DebtStatus.PARTIAL ? (
                          <>Cicilan ({percent}% terbayar)</>
                        ) : (
                          <>Belum lunas</>
                        )}
                      </span>
                      <span className="text-[#76837B] tabular-nums">
                        Terbayar {formatRupiah(d.paidAmount)}
                      </span>
                    </div>
                  </div>

                  {d.note && (
                    <p className="text-xs text-[#536058] bg-[#FAF9F5] rounded-xl px-3 py-2 leading-relaxed">
                      {d.note}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EFECE3] flex items-center justify-between gap-2">
                  {!isPaid ? (
                    <button
                      type="button"
                      onClick={() => openPaymentModal(d)}
                      className="px-3.5 py-2 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] transition-colors cursor-pointer"
                    >
                      {isPayable ? 'Catat bayar / lunasi' : 'Catat terima / lunasi'}
                    </button>
                  ) : (
                    <span className="text-xs text-[#76837B]">Selesai dibayar</span>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(d)}
                      aria-label="Edit catatan"
                      className="p-2 rounded-lg text-[#76837B] hover:text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDebt(d)}
                      aria-label="Hapus catatan"
                      className="p-2 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Debt Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2A24]/40 backdrop-blur-[2px] sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg bg-white border border-[#E7E4DA] rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D5D1C5] mx-auto mt-3" />
            <div className="px-6 pt-4 sm:pt-6 pb-4 border-b border-[#E7E4DA] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1F2A24]">
                {editing ? 'Edit Hutang / Piutang' : 'Catat Hutang / Piutang'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup"
                className="p-2 -mr-2 rounded-xl text-[#76837B] hover:bg-[#F4F1EA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="overflow-y-auto px-6 py-5 space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F1EA] rounded-xl">
                <button
                  type="button"
                  onClick={() => setDebtType(DebtType.PAYABLE)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    debtType === DebtType.PAYABLE
                      ? 'bg-white text-[#B84233] shadow-xs'
                      : 'text-[#536058]'
                  }`}
                >
                  Hutang saya
                </button>
                <button
                  type="button"
                  onClick={() => setDebtType(DebtType.RECEIVABLE)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    debtType === DebtType.RECEIVABLE
                      ? 'bg-white text-[#2D6A4F] shadow-xs'
                      : 'text-[#536058]'
                  }`}
                >
                  Piutang (dipinjam teman)
                </button>
              </div>

              <div>
                <label htmlFor="debt-person" className="block text-xs font-medium text-[#536058] mb-1.5">
                  {debtType === DebtType.PAYABLE ? 'Nama pemberi pinjaman' : 'Nama peminjam'}
                </label>
                <input
                  id="debt-person"
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_PERSON_NAME_LEN}
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="Contoh: Dina / Andi / Warung Kos"
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              <div>
                <label htmlFor="debt-title" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Keperluan
                </label>
                <input
                  id="debt-title"
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_TITLE_LEN}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Patungan print tugas kelompok"
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              <div>
                <label htmlFor="debt-amount" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Nominal (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#76837B]">
                    Rp
                  </span>
                  <input
                    id="debt-amount"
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
                  {[10000, 20000, 50000, 100000, 200000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAmountRaw(formatInputDigits(String(v)))}
                      className="px-2.5 py-1 rounded-lg border border-[#E7E4DA] text-xs font-medium text-[#536058] hover:border-[#2D6A4F] hover:text-[#2D6A4F] cursor-pointer tabular-nums"
                    >
                      {formatRupiah(v)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="debt-date" className="block text-xs font-medium text-[#536058] mb-1.5">
                    Tanggal pinjam
                  </label>
                  <input
                    id="debt-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
                <div>
                  <label htmlFor="debt-due" className="block text-xs font-medium text-[#536058] mb-1.5">
                    Jatuh tempo (opsional)
                  </label>
                  <input
                    id="debt-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="debt-note" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Catatan tambahan (opsional)
                </label>
                <textarea
                  id="debt-note"
                  rows={2}
                  maxLength={SCHEMA_LIMITS.MAX_NOTE_LEN}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Janji bayar setelah uang jajan turun"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F] resize-none"
                />
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233]">
                  {formError}
                </div>
              )}

              <div className="pt-2 pb-safe flex gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="flex-1 min-h-[46px] rounded-xl border border-[#E7E4DA] text-sm font-medium text-[#536058] hover:bg-[#F4F1EA] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-[2] min-h-[46px] rounded-xl bg-[#2D6A4F] text-white text-sm font-semibold hover:bg-[#255741] cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Simpan catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment / Settlement Modal */}
      {payingDebt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F2A24]/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-[#E7E4DA] rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1F2A24]">
                  {payingDebt.type === DebtType.PAYABLE
                    ? 'Catat pembayaran hutang'
                    : 'Catat penerimaan piutang'}
                </h2>
                <p className="text-xs text-[#76837B] mt-0.5">
                  {payingDebt.personName} · {payingDebt.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingDebt(null)}
                aria-label="Tutup"
                className="p-1.5 -mr-1.5 -mt-1.5 rounded-lg text-[#76837B] hover:bg-[#F4F1EA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E7E4DA] flex items-center justify-between text-xs">
              <span className="text-[#536058]">Sisa belum lunas</span>
              <span className="font-mono font-bold text-[#1F2A24] tabular-nums">
                {formatRupiah(Math.max(0, payingDebt.amount - payingDebt.paidAmount))}
              </span>
            </div>

            <form onSubmit={handleConfirmPayment} className="space-y-4">
              <div>
                <label htmlFor="pay-amount" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Jumlah yang {payingDebt.type === DebtType.PAYABLE ? 'dibayar' : 'diterima'} (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#76837B]">
                    Rp
                  </span>
                  <input
                    id="pay-amount"
                    type="text"
                    inputMode="numeric"
                    value={payAmountRaw}
                    onChange={(e) => setPayAmountRaw(formatInputDigits(e.target.value))}
                    required
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E7E4DA] bg-white font-mono text-base font-semibold text-[#1F2A24] tabular-nums focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPayAmountRaw(
                      formatInputDigits(
                        String(Math.max(0, payingDebt.amount - payingDebt.paidAmount))
                      )
                    )
                  }
                  className="mt-2 text-xs font-medium text-[#2D6A4F] hover:text-[#255741] cursor-pointer"
                >
                  Isi penuh (lunasi semua sisa)
                </button>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncToBalance}
                  onChange={(e) => setSyncToBalance(e.target.checked)}
                  className="mt-0.5 accent-[#2D6A4F]"
                />
                <span className="text-xs text-[#536058] leading-relaxed">
                  Catat juga ke saldo utama ({' '}
                  {payingDebt.type === DebtType.PAYABLE
                    ? 'sebagai Pengeluaran'
                    : 'sebagai Pemasukan'}{' '}
                  otomatis saat disimpan)
                </span>
              </label>

              {payError && (
                <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233]">
                  {payError}
                </div>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPayingDebt(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E7E4DA] text-sm font-medium text-[#536058] hover:bg-[#F4F1EA] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting}
                  className="flex-[2] min-h-[44px] rounded-xl bg-[#2D6A4F] text-white text-sm font-semibold hover:bg-[#255741] cursor-pointer disabled:opacity-60"
                >
                  {paySubmitting ? 'Menyimpan...' : 'Simpan pembayaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
