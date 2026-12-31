import * as XLSX from 'xlsx';
import { TransactionWithBalance } from '../types';
import { getTransactionTypeLabel } from './calculations';
import { formatDateID, getTodayISO } from './format';

function buildExportRows(rows: TransactionWithBalance[]) {
  return rows.map((tx) => ({
    Tanggal: formatDateID(tx.date),
    'Tanggal (ISO)': tx.date,
    Jenis: getTransactionTypeLabel(tx.type),
    Nama: tx.title,
    Kategori: tx.category,
    'Nominal (Rp)': tx.amount,
    'Metode Pembayaran': tx.paymentMethod || '-',
    Keterangan: tx.note || '-',
    'Saldo Total Setelah (Rp)': tx.balanceAfterTotal,
    'Saldo Utama Setelah (Rp)': tx.balanceAfterMain,
    'Tabungan KKN Setelah (Rp)': tx.balanceAfterKkn,
  }));
}

export function exportTransactionsToExcel(
  rows: TransactionWithBalance[],
  filenamePrefix = 'MyMoneyTracker_Laporan'
): void {
  const data = buildExportRows(rows);
  const worksheet = XLSX.utils.json_to_sheet(data);

  // Clean column widths
  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 13 },
    { wch: 20 },
    { wch: 26 },
    { wch: 24 },
    { wch: 16 },
    { wch: 18 },
    { wch: 28 },
    { wch: 22 },
    { wch: 22 },
    { wch: 22 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Riwayat Transaksi');
  XLSX.writeFile(workbook, `${filenamePrefix}_${getTodayISO()}.xlsx`);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCsv(
  rows: TransactionWithBalance[],
  filenamePrefix = 'MyMoneyTracker_Laporan'
): void {
  const data = buildExportRows(rows);
  const headers = data.length > 0
    ? Object.keys(data[0])
    : [
        'Tanggal',
        'Tanggal (ISO)',
        'Jenis',
        'Nama',
        'Kategori',
        'Nominal (Rp)',
        'Metode Pembayaran',
        'Keterangan',
        'Saldo Total Setelah (Rp)',
        'Saldo Utama Setelah (Rp)',
        'Tabungan KKN Setelah (Rp)',
      ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...data.map((row) =>
      headers.map((h) => escapeCsvCell((row as Record<string, unknown>)[h])).join(',')
    ),
  ];

  // UTF-8 BOM for proper Excel rendering of Indonesian characters
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function buildDebtExportRows(
  rows: {
    date: string;
    dueDate: string;
    type: string;
    personName: string;
    title: string;
    amount: number;
    paidAmount: number;
    status: string;
    note: string;
  }[]
) {
  return rows.map((d) => ({
    Tanggal: formatDateID(d.date),
    Jenis: d.type === 'payable' ? 'Hutang Saya' : 'Piutang',
    'Nama Pihak': d.personName,
    Keperluan: d.title,
    'Nominal Awal (Rp)': d.amount,
    'Sudah Dibayar (Rp)': d.paidAmount,
    'Sisa (Rp)': Math.max(0, d.amount - d.paidAmount),
    'Jatuh Tempo': d.dueDate ? formatDateID(d.dueDate) : '-',
    Status:
      d.status === 'paid' ? 'Lunas' : d.status === 'partial' ? 'Cicilan / Sebagian' : 'Belum Lunas',
    Catatan: d.note || '-',
  }));
}

export function exportDebtsToExcel(
  rows: {
    date: string;
    dueDate: string;
    type: string;
    personName: string;
    title: string;
    amount: number;
    paidAmount: number;
    status: string;
    note: string;
  }[]
): void {
  const data = buildDebtExportRows(rows);
  const worksheet = XLSX.utils.json_to_sheet(data);
  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 24 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 26 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Hutang & Piutang');
  XLSX.writeFile(workbook, `MyMoneyTracker_HutangPiutang_${getTodayISO()}.xlsx`);
}

export function exportDebtsToCsv(
  rows: {
    date: string;
    dueDate: string;
    type: string;
    personName: string;
    title: string;
    amount: number;
    paidAmount: number;
    status: string;
    note: string;
  }[]
): void {
  const data = buildDebtExportRows(rows);
  const headers =
    data.length > 0
      ? Object.keys(data[0])
      : [
          'Tanggal',
          'Jenis',
          'Nama Pihak',
          'Keperluan',
          'Nominal Awal (Rp)',
          'Sudah Dibayar (Rp)',
          'Sisa (Rp)',
          'Jatuh Tempo',
          'Status',
          'Catatan',
        ];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...data.map((row) =>
      headers.map((h) => escapeCsvCell((row as Record<string, unknown>)[h])).join(',')
    ),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `MyMoneyTracker_HutangPiutang_${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
