import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  SavingsGoalFormInput,
  SavingsGoalSummary,
  SCHEMA_LIMITS,
  TransactionFormInput,
  TransactionRecord,
  TransactionType,
} from '../types';
import {
  formatDateID,
  formatInputDigits,
  formatRupiah,
  getTodayISO,
  parseNumericInput,
} from '../utils/format';

interface KknSavingsViewProps {
  goals: SavingsGoalSummary[];
  savingTransactions: TransactionRecord[];
  totalSaved: number;
  mainBalance: number;
  onCreateGoal: (input: SavingsGoalFormInput) => Promise<void>;
  onEditGoal: (goal: SavingsGoalSummary, input: SavingsGoalFormInput) => Promise<void>;
  onDeleteGoal: (goal: SavingsGoalSummary) => void;
  onSaveTransfer: (input: TransactionFormInput) => Promise<void>;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (tx: TransactionRecord) => void;
}

const GOAL_TEMPLATES = [
  'Tabungan KKN',
  'Dana Darurat',
  'Kebutuhan Kuliah',
  'Beli Laptop / HP',
  'Skincare & Pribadi',
  'Liburan',
];

export const KknSavingsView: React.FC<KknSavingsViewProps> = ({
  goals,
  savingTransactions,
  totalSaved,
  mainBalance,
  onCreateGoal,
  onEditGoal,
  onDeleteGoal,
  onSaveTransfer,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  // Goal Create/Edit Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalSummary | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTargetRaw, setGoalTargetRaw] = useState('');
  const [goalNote, setGoalNote] = useState('');
  const [goalError, setGoalError] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  // Transfer Form
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [selectedGoalName, setSelectedGoalName] = useState<string>(goals[0]?.name ?? '');
  const [date, setDate] = useState(getTodayISO());
  const [amountRaw, setAmountRaw] = useState('');
  const [note, setNote] = useState('');
  const [savingTx, setSavingTx] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // History filter
  const [historyFilter, setHistoryFilter] = useState<string>('all');

  const totalTarget = useMemo(
    () => goals.reduce((acc, g) => acc + (g.target > 0 ? g.target : 0), 0),
    [goals]
  );
  const overallPercent =
    totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;
  const totalShortfall = Math.max(0, totalTarget - totalSaved);

  const effectiveGoalName =
    goals.find((g) => g.name === selectedGoalName)?.name ?? goals[0]?.name ?? '';
  const activeGoal = goals.find((g) => g.name === effectiveGoalName);

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return savingTransactions;
    return savingTransactions.filter((t) => t.category === historyFilter);
  }, [savingTransactions, historyFilter]);

  const openCreateGoal = (prefillName = '') => {
    setEditingGoal(null);
    setGoalName(prefillName);
    setGoalTargetRaw('');
    setGoalNote('');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: SavingsGoalSummary) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalTargetRaw(goal.target > 0 ? formatInputDigits(String(goal.target)) : '');
    setGoalNote(goal.note || '');
    setGoalError('');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoalError('');
    const cleanName = goalName.trim();
    if (!cleanName) {
      setGoalError('Nama tabungan wajib diisi.');
      return;
    }
    const duplicate = goals.some(
      (g) => g.name.toLowerCase() === cleanName.toLowerCase() && g.id !== editingGoal?.id
    );
    if (duplicate) {
      setGoalError('Nama tabungan tersebut sudah ada. Gunakan nama lain.');
      return;
    }

    setSavingGoal(true);
    try {
      const payload: SavingsGoalFormInput = {
        name: cleanName.slice(0, SCHEMA_LIMITS.MAX_CATEGORY_LEN),
        target: parseNumericInput(goalTargetRaw),
        note: goalNote.trim().slice(0, SCHEMA_LIMITS.MAX_GOAL_NOTE_LEN),
      };
      if (editingGoal) {
        await onEditGoal(editingGoal, payload);
        if (selectedGoalName === editingGoal.name) {
          setSelectedGoalName(payload.name);
        }
      } else {
        await onCreateGoal(payload);
        setSelectedGoalName(payload.name);
      }
      setGoalModalOpen(false);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Gagal menyimpan pos tabungan.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleQuickTransfer = (goal: SavingsGoalSummary, nextMode: 'deposit' | 'withdraw') => {
    setMode(nextMode);
    setSelectedGoalName(goal.name);
    setError('');
    setSuccess('');
    document.getElementById('transfer-form-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!effectiveGoalName) {
      setError('Buat pos tabungan terlebih dahulu sebelum melakukan setoran.');
      return;
    }

    const amount = parseNumericInput(amountRaw);
    if (!date || !SCHEMA_LIMITS.DATE_PATTERN.test(date)) {
      setError('Tanggal transfer wajib diisi.');
      return;
    }
    if (!amount || amount <= 0) {
      setError('Nominal harus lebih besar dari Rp0.');
      return;
    }
    if (mode === 'deposit' && amount > mainBalance) {
      setError(
        `Saldo utama tersedia tidak cukup (${formatRupiah(mainBalance)}). Catat pemasukan dulu atau kecilkan nominal.`
      );
      return;
    }
    const goalBalance = activeGoal?.savedAmount ?? 0;
    if (mode === 'withdraw' && amount > goalBalance) {
      setError(`Saldo "${effectiveGoalName}" tidak cukup (${formatRupiah(goalBalance)}).`);
      return;
    }

    setSavingTx(true);
    try {
      await onSaveTransfer({
        type: mode === 'deposit' ? TransactionType.SAVING_DEPOSIT : TransactionType.SAVING_WITHDRAW,
        date,
        title: (
          note.trim() ||
          (mode === 'deposit' ? `Setor ${effectiveGoalName}` : `Tarik ${effectiveGoalName}`)
        ).slice(0, SCHEMA_LIMITS.MAX_TITLE_LEN),
        category: effectiveGoalName,
        amount,
        paymentMethod: 'Transfer internal',
        note: note.trim().slice(0, SCHEMA_LIMITS.MAX_NOTE_LEN),
      });
      setAmountRaw('');
      setNote('');
      setSuccess(
        mode === 'deposit'
          ? `Berhasil menyisihkan ${formatRupiah(amount)} ke "${effectiveGoalName}".`
          : `Berhasil menarik ${formatRupiah(amount)} dari "${effectiveGoalName}" ke Saldo Utama.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat transfer tabungan.');
    } finally {
      setSavingTx(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight">
            Tabungan & Target
          </h1>
          <p className="text-sm text-[#536058]">
            Buat berbagai pos tabungan dengan nama dan target bebas sesuai kebutuhanmu (mis. KKN,
            dana darurat, laptop, atau liburan). Perpindahan dana bersifat transfer internal.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateGoal()}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Tambah pos tabungan
        </button>
      </div>

      {/* Total Summary */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="space-y-1">
            <p className="text-xs text-[#76837B]">Total semua tabungan</p>
            <p className="font-mono text-2xl font-bold text-[#2D6A4F] tabular-nums">
              {formatRupiah(totalSaved)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#76837B]">Total target gabungan</p>
            <p className="font-mono text-2xl font-bold text-[#1F2A24] tabular-nums">
              {totalTarget > 0 ? formatRupiah(totalTarget) : 'Belum diatur'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#76837B]">Kekurangan menuju semua target</p>
            <p className="font-mono text-2xl font-bold text-[#1F2A24] tabular-nums">
              {totalTarget > 0 ? formatRupiah(totalShortfall) : 'Rp0'}
            </p>
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="w-full h-2.5 rounded-full bg-[#EFECE3] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2D6A4F] transition-all duration-300"
              style={{ width: `${totalTarget > 0 ? overallPercent : 0}%` }}
            />
          </div>
          <p className="text-xs text-[#76837B]">
            {goals.length} pos tabungan ·{' '}
            {totalTarget > 0
              ? `${overallPercent}% dari total target tercapai`
              : 'Transfer internal, tidak mengurangi saldo total keseluruhan'}
          </p>
        </div>
      </section>

      {/* Savings Goals Grid */}
      {goals.length === 0 ? (
        <section className="bg-white border border-[#E7E4DA] rounded-2xl p-8 text-center space-y-4">
          <PiggyBank className="w-9 h-9 text-[#9BB0A3] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#1F2A24]">Belum ada pos tabungan</h2>
            <p className="text-xs text-[#76837B] max-w-md mx-auto">
              Buat tabungan pertamamu dengan nama bebas — atau pilih salah satu contoh di bawah
              untuk langsung mengisi formulir.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {GOAL_TEMPLATES.map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => openCreateGoal(tpl)}
                className="px-3.5 py-2 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] text-xs font-medium text-[#1F2A24] hover:border-[#2D6A4F] hover:text-[#2D6A4F] hover:bg-[#F3F8F5] transition-colors cursor-pointer"
              >
                + {tpl}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {goals.map((goal) => (
            <article
              key={goal.id}
              className="bg-white border border-[#E7E4DA] rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold text-[#1F2A24] truncate">
                      {goal.name}
                    </h2>
                    {goal.note && (
                      <p className="text-xs text-[#76837B] line-clamp-2 mt-0.5">{goal.note}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`Ubah ${goal.name}`}
                      title="Ubah nama & target"
                      className="p-1.5 rounded-lg text-[#76837B] hover:text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {!goal.isLegacy && (
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal)}
                        aria-label={`Hapus ${goal.name}`}
                        title="Hapus pos tabungan"
                        className="p-1.5 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <p className="font-mono text-2xl font-bold text-[#2D6A4F] tabular-nums">
                    {formatRupiah(goal.savedAmount)}
                  </p>
                  <p className="text-xs text-[#76837B] mt-0.5">
                    {goal.target > 0
                      ? `Target ${formatRupiah(goal.target)} · Kurang ${formatRupiah(goal.shortfall)}`
                      : 'Target bebas (belum diatur)'}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="w-full h-2 rounded-full bg-[#EFECE3] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2D6A4F] transition-all duration-300"
                      style={{ width: `${goal.target > 0 ? goal.percent : 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#536058]">
                    <span>{goal.target > 0 ? `${goal.percent}% tercapai` : `${goal.transactionCount} transaksi`}</span>
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      className="font-medium text-[#2D6A4F] hover:text-[#255741] cursor-pointer"
                    >
                      Ubah nama
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFECE3] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickTransfer(goal, 'deposit')}
                  className="py-2 rounded-xl bg-[#F3F8F5] border border-[#DCE7DF] text-xs font-semibold text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
                >
                  Setor
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickTransfer(goal, 'withdraw')}
                  className="py-2 rounded-xl border border-[#E7E4DA] text-xs font-semibold text-[#536058] hover:bg-[#F4F1EA] cursor-pointer"
                >
                  Tarik
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Transfer Form + History */}
      <div id="transfer-form-section" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F1EA] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('deposit');
                setError('');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'deposit'
                  ? 'bg-white text-[#2D6A4F] shadow-xs'
                  : 'text-[#536058] hover:text-[#1F2A24]'
              }`}
            >
              Setor tabungan
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('withdraw');
                setError('');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'withdraw'
                  ? 'bg-white text-[#A16207] shadow-xs'
                  : 'text-[#536058] hover:text-[#1F2A24]'
              }`}
            >
              Tarik ke saldo utama
            </button>
          </div>

          <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E7E4DA] text-xs text-[#536058] leading-relaxed">
            {mode === 'deposit'
              ? `Memindahkan dari Saldo Utama (${formatRupiah(mainBalance)}) ke pos tabungan yang dipilih.`
              : `Memindahkan dari "${effectiveGoalName || 'tabungan'}" (${formatRupiah(activeGoal?.savedAmount ?? 0)}) kembali ke Saldo Utama.`}
          </div>

          <form onSubmit={handleSubmitTransfer} className="space-y-4">
            <div>
              <label htmlFor="sav-goal" className="block text-xs font-medium text-[#536058] mb-1.5">
                Pilih pos tabungan
              </label>
              {goals.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openCreateGoal()}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-dashed border-[#C7C2B4] text-xs font-medium text-[#2D6A4F] hover:bg-[#F3F8F5] cursor-pointer"
                >
                  + Buat pos tabungan terlebih dahulu
                </button>
              ) : (
                <select
                  id="sav-goal"
                  value={effectiveGoalName}
                  onChange={(e) => setSelectedGoalName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                >
                  {goals.map((g) => (
                    <option key={g.id} value={g.name}>
                      {g.name} ({formatRupiah(g.savedAmount)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="sav-date" className="block text-xs font-medium text-[#536058] mb-1.5">
                Tanggal transfer
              </label>
              <input
                id="sav-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div>
              <label htmlFor="sav-amount" className="block text-xs font-medium text-[#536058] mb-1.5">
                Jumlah uang (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#76837B]">
                  Rp
                </span>
                <input
                  id="sav-amount"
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
                {[20000, 50000, 100000, 150000].map((val) => (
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
              <label htmlFor="sav-note" className="block text-xs font-medium text-[#536058] mb-1.5">
                Catatan (opsional)
              </label>
              <input
                id="sav-note"
                type="text"
                maxLength={SCHEMA_LIMITS.MAX_NOTE_LEN}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Sisihkan dari uang jajan"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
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
              disabled={savingTx || goals.length === 0}
              className="w-full min-h-[46px] rounded-xl bg-[#2D6A4F] text-white text-sm font-semibold hover:bg-[#255741] transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingTx
                ? 'Menyimpan...'
                : mode === 'deposit'
                  ? 'Simpan setoran'
                  : 'Simpan penarikan'}
            </button>
          </form>
        </section>

        {/* Savings History */}
        <section className="lg:col-span-7 bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-[#1F2A24]">
              Riwayat transfer tabungan
            </h2>
            {goals.length > 1 && (
              <select
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
                aria-label="Filter pos tabungan"
                className="min-h-[36px] px-3 rounded-xl border border-[#E7E4DA] bg-white text-xs text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              >
                <option value="all">Semua pos ({savingTransactions.length})</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <PiggyBank className="w-8 h-8 text-[#9BB0A3] mx-auto" />
              <p className="text-sm font-medium text-[#536058]">Belum ada transfer tabungan</p>
              <p className="text-xs text-[#76837B]">
                Sisihkan sebagian dari saldo utamamu ke pos tabungan yang kamu buat.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE3]">
              {filteredHistory.map((tx) => {
                const isDeposit = tx.type === TransactionType.SAVING_DEPOSIT;
                return (
                  <div key={tx.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isDeposit
                            ? 'bg-[#EAF2ED] text-[#2D6A4F]'
                            : 'bg-[#FEF9EA] text-[#A16207]'
                        }`}
                      >
                        {isDeposit ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1F2A24] truncate">{tx.title}</p>
                        <p className="text-xs text-[#76837B] truncate">
                          {formatDateID(tx.date)} · {tx.category} ·{' '}
                          {isDeposit ? 'Setor' : 'Tarik ke Utama'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          isDeposit ? 'text-[#2D6A4F]' : 'text-[#A16207]'
                        }`}
                      >
                        {isDeposit ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        aria-label="Edit transfer"
                        className="p-2 rounded-lg text-[#76837B] hover:text-[#2D6A4F] hover:bg-[#EAF2ED] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx)}
                        aria-label="Hapus transfer"
                        className="p-2 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Create / Edit Savings Goal Modal */}
      {goalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2A24]/40 backdrop-blur-[2px] sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white border border-[#E7E4DA] rounded-t-3xl sm:rounded-2xl max-h-[90vh] flex flex-col">
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D5D1C5] mx-auto mt-3" />
            <div className="px-6 pt-4 sm:pt-6 pb-4 border-b border-[#E7E4DA] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1F2A24]">
                {editingGoal ? 'Ubah Nama & Target Tabungan' : 'Tambah Pos Tabungan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                aria-label="Tutup"
                className="p-2 -mr-2 rounded-xl text-[#76837B] hover:bg-[#F4F1EA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="overflow-y-auto px-6 py-5 space-y-4">
              <div>
                <label htmlFor="goal-name" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Nama tabungan
                </label>
                <input
                  id="goal-name"
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_CATEGORY_LEN}
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Contoh: Dana Darurat, Beli Laptop, Tabungan KKN"
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                />
                {!editingGoal && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {GOAL_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setGoalName(tpl)}
                        className="px-2.5 py-1 rounded-lg border border-[#E7E4DA] text-[11px] font-medium text-[#536058] hover:border-[#2D6A4F] hover:text-[#2D6A4F] cursor-pointer"
                      >
                        {tpl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="goal-target" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Target nominal (opsional)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#76837B]">
                    Rp
                  </span>
                  <input
                    id="goal-target"
                    type="text"
                    inputMode="numeric"
                    value={goalTargetRaw}
                    onChange={(e) => setGoalTargetRaw(formatInputDigits(e.target.value))}
                    placeholder="0 (kosongkan jika tanpa target)"
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] font-mono text-sm font-semibold text-[#1F2A24] tabular-nums focus:outline-none focus:border-[#2D6A4F] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="goal-note" className="block text-xs font-medium text-[#536058] mb-1.5">
                  Keterangan singkat (opsional)
                </label>
                <input
                  id="goal-note"
                  type="text"
                  maxLength={SCHEMA_LIMITS.MAX_GOAL_NOTE_LEN}
                  value={goalNote}
                  onChange={(e) => setGoalNote(e.target.value)}
                  placeholder="Contoh: Untuk perlengkapan & biaya hidup"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              {editingGoal && editingGoal.transactionCount > 0 && (
                <p className="text-[11px] text-[#536058] bg-[#F3F8F5] border border-[#D4E4DA] rounded-xl p-3">
                  Jika nama diubah, {editingGoal.transactionCount} riwayat setoran/penarikan lama
                  akan otomatis ikut diperbarui ke nama baru.
                </p>
              )}

              {goalError && (
                <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233]">
                  {goalError}
                </div>
              )}

              <div className="pt-2 pb-safe flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E7E4DA] text-sm font-medium text-[#536058] hover:bg-[#F4F1EA] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingGoal}
                  className="flex-[2] min-h-[44px] rounded-xl bg-[#2D6A4F] text-white text-sm font-semibold hover:bg-[#255741] cursor-pointer disabled:opacity-60"
                >
                  {savingGoal ? 'Menyimpan...' : editingGoal ? 'Simpan perubahan' : 'Buat tabungan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
