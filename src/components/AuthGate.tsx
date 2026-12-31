import React, { useEffect, useState } from 'react';
import { ExternalLink, PiggyBank, ShieldCheck, TrendingUp, Wallet } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';

const NEW_TAB_ERROR_CODES = new Set([
  'auth/popup-blocked',
  'auth/unauthorized-domain',
  'auth/web-storage-unsupported',
  'auth/operation-not-supported-in-this-environment',
  'auth/internal-error',
]);

function mapAuthError(err: unknown): { message: string; code: string; suggestNewTab: boolean } {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';
  const rawMsg = err instanceof Error ? err.message : String(err ?? '');
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

  if (rawCode === 'auth/popup-closed-by-user') {
    return {
      message: 'Jendela login Google ditutup sebelum selesai. Silakan coba lagi.',
      code: rawCode,
      suggestNewTab: false,
    };
  }
  if (rawCode === 'auth/cancelled-popup-request') {
    return {
      message:
        'Permintaan login sebelumnya dibatalkan. Klik tombol satu kali dan selesaikan di jendela yang terbuka.',
      code: rawCode,
      suggestNewTab: false,
    };
  }
  if (rawCode === 'auth/popup-blocked') {
    return {
      message:
        'Pop-up login diblokir browser. Izinkan pop-up untuk situs ini atau buka aplikasi di tab baru.',
      code: rawCode,
      suggestNewTab: true,
    };
  }
  if (rawCode === 'auth/unauthorized-domain') {
    return {
      message: `Domain halaman ini (${hostname || 'tidak diketahui'}) belum terdaftar di Firebase Authorized Domains.`,
      code: rawCode,
      suggestNewTab: true,
    };
  }
  if (rawCode === 'auth/operation-not-allowed') {
    return {
      message: 'Metode login Google belum diaktifkan di Firebase Console.',
      code: rawCode,
      suggestNewTab: false,
    };
  }
  if (rawCode === 'auth/network-request-failed') {
    return {
      message:
        'Koneksi ke layanan login Google gagal. Periksa internet, VPN, atau pemblokir iklan lalu coba lagi.',
      code: rawCode,
      suggestNewTab: false,
    };
  }
  if (
    rawCode === 'auth/web-storage-unsupported' ||
    rawCode === 'auth/operation-not-supported-in-this-environment' ||
    rawMsg.toLowerCase().includes('missing-initial-state') ||
    rawMsg.toLowerCase().includes('sessionstorage')
  ) {
    return {
      message:
        'Browser memblokir penyimpanan sesi atau cookie pihak ketiga. Izinkan cookie untuk situs ini atau buka di tab baru.',
      code: rawCode || 'storage-blocked',
      suggestNewTab: true,
    };
  }
  if (rawCode === 'auth/internal-error') {
    return {
      message:
        'Terjadi kendala saat menghubungi jendela login Google. Coba buka aplikasi di tab baru atau izinkan pop-up dan cookie pihak ketiga.',
      code: rawCode,
      suggestNewTab: true,
    };
  }

  const detail = rawCode || rawMsg;
  return {
    message: detail
      ? `Gagal masuk dengan Google (${detail}). Coba lagi atau buka aplikasi di tab baru.`
      : 'Gagal masuk dengan Google. Pastikan koneksi internet aktif dan coba lagi.',
    code: rawCode,
    suggestNewTab: true,
  };
}

export const AuthGate: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [suggestNewTab, setSuggestNewTab] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [currentHref, setCurrentHref] = useState('');

  useEffect(() => {
    setCurrentHref(window.location.href);
    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }
  }, []);

  const handleLogin = async () => {
    if (loading) return;
    setError('');
    setErrorCode('');
    setSuggestNewTab(false);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google Sign-In Error:', err);
      const mapped = mapAuthError(err);
      setError(mapped.message);
      setErrorCode(mapped.code);
      setSuggestNewTab(mapped.suggestNewTab || NEW_TAB_ERROR_CODES.has(mapped.code));
    } finally {
      setLoading(false);
    }
  };

  const showNewTabLink = Boolean(currentHref) && (suggestNewTab || isInIframe);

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
            Pengelolaan Uang Jajan, Tabungan & Hutang Piutang
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1F2A24] leading-[1.15] tracking-tight text-balance">
            Catat setiap rupiah dengan tenang dan terukur.
          </h1>
          <p className="text-base text-[#536058] leading-relaxed max-w-xl">
            Dirancang khusus untuk mahasiswa dengan pemasukan terbatas. Pantau saldo real-time,
            jaga anggaran makan dan kuliah, pisahkan berbagai target tabungan tanpa hitung ganda,
            serta catat hutang dan piutang dengan rapi.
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
              <h2 className="text-sm font-semibold text-[#1F2A24]">Tabungan & Target</h2>
              <p className="text-xs text-[#536058] leading-relaxed">
                Buat banyak pos tabungan sesuai kebutuhan, terpisah dari konsumsi.
              </p>
            </div>
            <div className="space-y-1.5">
              <ShieldCheck className="w-4 h-4 text-[#2D6A4F]" />
              <h2 className="text-sm font-semibold text-[#1F2A24]">Tersimpan aman</h2>
              <p className="text-xs text-[#536058] leading-relaxed">
                Catatan pribadi tersinkronisasi, lengkap dengan hutang piutang dan ekspor Excel/CSV.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6 sm:p-8 space-y-5">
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
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#F2CBC5] text-xs text-[#B84233] space-y-1.5"
              >
                <p className="leading-relaxed">{error}</p>
                {errorCode && (
                  <p className="font-mono text-[11px] text-[#9A3528]/80">Kode: {errorCode}</p>
                )}
              </div>
            )}

            <div className="space-y-3">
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

              {showNewTabLink && (
                <a
                  href={currentHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#E7E4DA] text-[#1F2A24] text-xs font-medium hover:bg-[#F1EFE7] transition-colors flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#2D6A4F]" />
                  <span>Buka aplikasi di tab baru</span>
                </a>
              )}
            </div>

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
