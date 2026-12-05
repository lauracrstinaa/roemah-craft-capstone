import { Info } from 'lucide-react';
import { IconTile, Page } from '../components';
import { BookOpen, ClipboardList, Landmark, MessageSquareWarning, Package, PackageCheck, Receipt, BarChart3 } from 'lucide-react';

const STEPS = [
  [Package, 'Cek stok', 'Buka menu Stok, ketik nama atau SKU. Lencana hijau berarti aman, kuning menipis, merah habis.'],
  [PackageCheck, 'Catat stok masuk atau keluar', 'Buka item, pilih tipe, sumber, dan jumlah, lalu Simpan. Stok tidak bisa kurang dari 0.'],
  [ClipboardList, 'Koreksi stok', 'Pergerakan tidak bisa diedit. Gunakan tipe Penyesuaian (+/−) dan isi catatan, misalnya "bunga layu".'],
  [Landmark, 'Isi modal awal', 'Khusus pemilik: menu Modal & Kategori. Modal tidak dihitung sebagai pemasukan.'],
  [Receipt, 'Catat transaksi', 'Menu Keuangan: pilih Pemasukan atau Pengeluaran, kategori, nominal, lalu Simpan.'],
  [BarChart3, 'Baca ringkasan', 'Menu Ringkasan: pilih periode. Saldo = modal + semua pemasukan − pengeluaran sampai akhir periode.'],
  [MessageSquareWarning, 'Keluhan pelanggan', 'Khusus pemilik: menu Asisten AI, tab Keluhan, untuk menandai status dan menulis catatan.'],
];

export default function Bantuan() {
  return (
    <Page title="Bantuan" subtitle="Panduan singkat memakai aplikasi.">
      <div className="grid gap-3 md:grid-cols-2">
        {STEPS.map(([Icon, t, d]) => (
          <div key={t} className="card flex gap-4"><IconTile icon={Icon} /><div><p className="font-semibold">{t}</p><p className="mt-1 text-plum-600">{d}</p></div></div>))}
      </div>
      <section className="card flex gap-4">
        <IconTile icon={Info} tone="info" />
        <div>
          <p className="font-semibold">Batasan sistem</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-plum-600">
            <li>Pergerakan stok tidak otomatis membuat transaksi keuangan, dan sebaliknya.</li>
            <li>Estimasi laba berbasis kas, tanpa harga pokok produksi (bukan laba rugi akuntansi).</li>
            <li>Tidak ada modul pesanan, DP, piutang, atau reservasi.</li>
          </ul>
        </div>
      </section>
    </Page>
  );
}
