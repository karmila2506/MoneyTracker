import React, { useEffect, useState } from 'react';
import { LogOut, Plus, Trash2 } from 'lucide-react';
import {
  AllowancePeriod,
  ALLOWANCE_PERIOD_LABELS,
  NavTab,
  SCHEMA_LIMITS,
  UserProfile,
} from '../types';
import { formatInputDigits, parseNumericInput } from '../utils/format';

interface SettingsViewProps {
  profile: UserProfile;
  userEmail: string;
  onSaveProfile: (
    updates: Partial<
      Pick<
        UserProfile,
        | 'displayName'
        | 'allowanceAmount'
        | 'allowancePeriod'
        | 'kknTarget'
        | 'incomeCategories'
        | 'expenseCategories'
      >
    >
  ) => Promise<void>;
  onNavigate: (tab: NavTab) => void;
  onSignOut: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  userEmail,
  onSaveProfile,
  onNavigate,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [allowanceRaw, setAllowanceRaw] = useState(
    formatInputDigits(String(profile.allowanceAmount))
  );
  const [allowancePeriod, setAllowancePeriod] = useState<AllowancePeriod>(profile.allowancePeriod);
  const [kknTargetRaw, setKknTargetRaw] = useState(
    profile.kknTarget > 0 ? formatInputDigits(String(profile.kknTarget)) : ''
  );
  const [newIncomeCat, setNewIncomeCat] = useState('');
  const [newExpenseCat, setNewExpenseCat] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setDisplayName(profile.displayName);
    setAllowanceRaw(formatInputDigits(String(profile.allowanceAmount)));
    setAllowancePeriod(profile.allowancePeriod);
    setKknTargetRaw(profile.kknTarget > 0 ? formatInputDigits(String(profile.kknTarget)) : '');
  }, [profile]);

  const handleSaveMain = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    const allowanceAmount = parseNumericInput(allowanceRaw);
    const kknTarget = parseNumericInput(kknTargetRaw);
    if (!displayName.trim()) {
      setError('Nama pengguna tidak boleh kosong.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim().slice(0, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN),
        allowanceAmount,
        allowancePeriod,
        kknTarget,
      });
      setMessage('Pengaturan berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const addCategory = async (kind: 'income' | 'expense') => {
    setError('');
    setMessage('');
    const raw = (kind === 'income' ? newIncomeCat : newExpenseCat).trim();
    if (!raw) return;
    const list = kind === 'income' ? profile.incomeCategories : profile.expenseCategories;
    if (list.length >= SCHEMA_LIMITS.MAX_CATEGORIES) {
      setError(`Maksimal ${SCHEMA_LIMITS.MAX_CATEGORIES} kategori.`);
      return;
    }
    if (list.some((c) => c.toLowerCase() === raw.toLowerCase())) {
      setError('Kategori tersebut sudah ada.');
      return;
    }
    const nextList = [...list, raw.slice(0, SCHEMA_LIMITS.MAX_CATEGORY_LEN)];
    await onSaveProfile(
      kind === 'income' ? { incomeCategories: nextList } : { expenseCategories: nextList }
    );
    if (kind === 'income') setNewIncomeCat('');
    else setNewExpenseCat('');
    setMessage(`Kategori "${raw}" ditambahkan.`);
  };

  const removeCategory = async (kind: 'income' | 'expense', cat: string) => {
    const list = kind === 'income' ? profile.incomeCategories : profile.expenseCategories;
    if (list.length <= 1) {
      setError('Minimal harus tersisa satu kategori.');
      return;
    }
    const nextList = list.filter((c) => c !== cat);
    await onSaveProfile(
      kind === 'income' ? { incomeCategories: nextList } : { expenseCategories: nextList }
    );
    setMessage(`Kategori "${cat}" dihapus.`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1F2A24] tracking-tight">
          Pengaturan
        </h1>
        <p className="text-sm text-[#536058]">
          Sesuaikan profil, uang jajan rutin, kategori transaksi, target tabungan KKN, dan akun.
        </p>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-[#EAF2ED] border border-[#CBE0D2] text-xs text-[#255741]">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233]">
          {error}
        </div>
      )}

      {/* Profile, Routine Allowance, Target */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-base font-semibold text-[#1F2A24] mb-4">
          Profil & Preferensi Keuangan
        </h2>
        <form onSubmit={handleSaveMain} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-name" className="block text-xs font-medium text-[#536058] mb-1.5">
                Nama pengguna
              </label>
              <input
                id="set-name"
                type="text"
                maxLength={SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#536058] mb-1.5">Mata uang</label>
              <input
                type="text"
                value="Rupiah (IDR)"
                readOnly
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-[#FAF9F5] text-sm text-[#536058]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="set-allow" className="block text-xs font-medium text-[#536058] mb-1.5">
                Jumlah pemasukan rutin (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#76837B]">
                  Rp
                </span>
                <input
                  id="set-allow"
                  type="text"
                  inputMode="numeric"
                  value={allowanceRaw}
                  onChange={(e) => setAllowanceRaw(formatInputDigits(e.target.value))}
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E7E4DA] bg-white font-mono text-sm font-semibold text-[#1F2A24] tabular-nums focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-period" className="block text-xs font-medium text-[#536058] mb-1.5">
                Periode uang jajan
              </label>
              <select
                id="set-period"
                value={allowancePeriod}
                onChange={(e) => setAllowancePeriod(e.target.value as AllowancePeriod)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E7E4DA] bg-white text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
              >
                {(Object.keys(ALLOWANCE_PERIOD_LABELS) as AllowancePeriod[]).map((p) => (
                  <option key={p} value={p}>
                    {ALLOWANCE_PERIOD_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="set-kkn" className="block text-xs font-medium text-[#536058] mb-1.5">
                Target tabungan KKN (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#76837B]">
                  Rp
                </span>
                <input
                  id="set-kkn"
                  type="text"
                  inputMode="numeric"
                  value={kknTargetRaw}
                  onChange={(e) => setKknTargetRaw(formatInputDigits(e.target.value))}
                  placeholder="0"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E7E4DA] bg-white font-mono text-sm font-semibold text-[#1F2A24] tabular-nums focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-sm font-semibold hover:bg-[#255741] transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan pengaturan'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('kkn')}
              className="px-4 py-2.5 rounded-xl border border-[#E7E4DA] text-sm font-medium text-[#536058] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
            >
              Kelola nama & target tabungan
            </button>
            <button
              type="button"
              onClick={() => onNavigate('budget')}
              className="px-4 py-2.5 rounded-xl border border-[#E7E4DA] text-sm font-medium text-[#536058] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
            >
              Atur anggaran per kategori
            </button>
          </div>
        </form>
      </section>

      {/* Categories Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#1F2A24]">
            Kategori Pemasukan
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={newIncomeCat}
              maxLength={SCHEMA_LIMITS.MAX_CATEGORY_LEN}
              onChange={(e) => setNewIncomeCat(e.target.value)}
              placeholder="Tambah kategori baru..."
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
            />
            <button
              type="button"
              onClick={() => void addCategory('income')}
              className="min-h-[42px] px-4 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah
            </button>
          </div>
          <ul className="divide-y divide-[#EFECE3]">
            {profile.incomeCategories.map((cat) => (
              <li key={cat} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <span className="text-[#1F2A24] truncate">{cat}</span>
                <button
                  type="button"
                  onClick={() => void removeCategory('income', cat)}
                  aria-label={`Hapus ${cat}`}
                  className="p-1.5 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#1F2A24]">
            Kategori Pengeluaran
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={newExpenseCat}
              maxLength={SCHEMA_LIMITS.MAX_CATEGORY_LEN}
              onChange={(e) => setNewExpenseCat(e.target.value)}
              placeholder="Tambah kategori baru..."
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#E7E4DA] text-sm text-[#1F2A24] focus:outline-none focus:border-[#2D6A4F]"
            />
            <button
              type="button"
              onClick={() => void addCategory('expense')}
              className="min-h-[42px] px-4 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold hover:bg-[#255741] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah
            </button>
          </div>
          <ul className="divide-y divide-[#EFECE3] max-h-80 overflow-y-auto pr-1">
            {profile.expenseCategories.map((cat) => (
              <li key={cat} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <span className="text-[#1F2A24] truncate">{cat}</span>
                <button
                  type="button"
                  onClick={() => void removeCategory('expense', cat)}
                  aria-label={`Hapus ${cat}`}
                  className="p-1.5 rounded-lg text-[#76837B] hover:text-[#B84233] hover:bg-[#FDF2F0] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Account */}
      <section className="bg-white border border-[#E7E4DA] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#1F2A24]">Akun Google</h2>
          <p className="text-xs text-[#76837B] mt-0.5">
            Masuk sebagai <strong className="text-[#1F2A24]">{userEmail}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E7E4DA] text-sm font-medium text-[#B84233] hover:bg-[#FDF2F0] hover:border-[#E6B9B2] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Keluar akun
        </button>
      </section>
    </div>
  );
};
