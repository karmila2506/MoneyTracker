import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'Terjadi kendala tak terduga saat memuat data.';
    if (error?.message) {
      try {
        const parsed = JSON.parse(error.message) as { error?: string };
        if (parsed.error?.includes('Quota exceeded')) {
          message = 'Kuota harian database sedang penuh. Kuota akan direset besok.';
        } else if (parsed.error?.includes('permission') || parsed.error?.includes('PERMISSION')) {
          message = 'Akses data ditolak. Pastikan Anda masuk dengan akun Google yang terverifikasi.';
        } else {
          message = parsed.error || error.message;
        }
      } catch {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E7E4DA] rounded-2xl p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-[#FDF2F0] text-[#B84233] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-semibold text-[#1F2A24] mb-2">
              Tidak dapat menampilkan halaman
            </h1>
            <p className="text-sm text-[#536058] mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-sm font-medium hover:bg-[#255741] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Muat ulang halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
