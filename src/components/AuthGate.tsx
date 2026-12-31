import React, { useState } from 'react';
import { PiggyBank, ShieldCheck, TrendingUp, Wallet } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';

export const AuthGate: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setError('Login dibatalkan. Silakan coba lagi.');
      } else if (msg.includes('popup-blocked')) {
        setError('Jendela login diblokir browser. Izinkan pop-up untuk melanjutkan.');
      } else {
        setError('Gagal masuk dengan Google. Pastikan koneksi internet aktif dan coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F5] flex flex-col justify-between">
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#2D6A4F] text-white flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-[#1F2A24] whitespace-nowrap">
            MyMoney Tracker
          </span>
        </div>
        <span className="text-xs font-medium text-[#536058] whitespace-nowrap">
          Keuangan Pribadi Mahasiswa
        </span>
      </header>

      <main className="w-full max-w-5xl mx-auto px-6 py-10 md:py-16 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-sm font-medium text-[#2D6A4F]">
            Pengelolaan Uang Jajan & Tabungan KKN
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1F2A24] leading-[1.15] tracking-tight text-balance">
            Catat setiap rupiah dengan tenang dan terukur.
          </h1>
          <p className="text-base text-[#536058] leading-relaxed max-w-xl">
            Dirancang khusus untuk mahasiswa dengan pemasukan terbatas. Pantau saldo real-time,
            jaga anggaran makan dan kebutuhan kuliah, serta pisahkan tabungan KKN tanpa hitung
            ganda.
          </p>

          <div className="grid sm:grid-cols-3 gap-5 pt-4 border-t border-[#E7E4DA]">
            <div className="space-y-1.5">
              <TrendingUp className="w-4 h-4 text-[#2D6A4F]" />
              <h2 className="text-sm font-semibold text-[#1F2A24]">Saldo real-time</h2>
              <p className="text-xs text-[#536058] leading-relaxed">
                Otomatis menghitung pemasukan dikurangi pengeluaran harian.
              </p>
            </div>
            <div className="space-y-1.5">
              <PiggyBank className="w-4 h-4 text-[#2D6A4F]" />
              <h2 className="text-sm font-semibold text-[#1F2A24]">Tabungan KKN</h2>
              <p className="text-xs text-[#536058] leading-relaxed">
                Transfer internal terpisah dari pengeluaran konsumsi biasa.
              </p>
            </div>
            <div className="space-y-1.5">
              <ShieldCheck className="w-4 h-4 text-[#2D6A4F]" />
              <h2 className="text-sm font-semibold text-[#1F2A24]">Tersimpan aman</h2>
              <p className="text-xs text-[#536058] leading-relaxed">
                Catatan pribadi tersinkronisasi dan bisa diekspor ke Excel atau CSV.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-semibold text-[#1F2A24]">
                Mulai kelola keuanganmu
              </h2>
              <p className="text-sm text-[#536058]">
                Masuk dengan akun Google agar data tetap tersimpan saat halaman dimuat ulang atau
                dibuka dari HP.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233]">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#2D6A4F] text-white text-sm font-semibold hover:bg-[#255741] active:scale-[0.99] transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              <span>{loading ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </button>

            <div className="pt-4 border-t border-[#E7E4DA] flex items-center justify-between text-xs text-[#76837B]">
              <span>Mulai bersih dari Rp0</span>
              <span aria-hidden="true">·</span>
              <span>Tanpa data demo</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-6 text-xs text-[#76837B]">
        MyMoney Tracker · Aplikasi pengelolaan keuangan pribadi mahasiswa
      </footer>
    </div>
  );
};
