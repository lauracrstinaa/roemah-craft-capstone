import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, PackagePlus, Search } from 'lucide-react';
import api from '../api';
import { Chip, Empty, Page, Skeleton, StatusBadge } from '../components';

const GROUPS = ['Buket', 'Bloombox', 'Bunga Satuan', 'Jasa Dekorasi', 'Sewa Perlengkapan Acara', 'Bahan Pendukung'];
const STATUSES = [['', 'Semua status'], ['aman', 'Aman'], ['menipis', 'Menipis'], ['habis', 'Habis'], ['tidak_dilacak', 'Dibuat sesuai pesanan']];

export default function Stok() {
  const [q, setQ] = useState(''); const [group, setGroup] = useState(''); const [ss, setSs] = useState('');
  const [items, setItems] = useState(null); const [err, setErr] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      setItems(null); setErr('');
      api.get('/items', { params: { search: q || undefined, group: group || undefined, stock_status: ss || undefined } })
        .then((r) => setItems(r.data.data)).catch((e) => setErr(e.userMessage));
    }, 300);
    return () => clearTimeout(t);
  }, [q, group, ss]);

  return (
    <Page title="Cek Stok" subtitle="Cari produk atau bahan untuk melihat ketersediaannya."
      action={<Link to="/stok/kelola" className="btn-outline"><PackagePlus size={18} strokeWidth={1.75} />Kelola Item</Link>}>
      <div className="space-y-3">
        <div className="relative">
          <Search size={18} strokeWidth={1.75} className="absolute left-4 top-1/2 -translate-y-1/2 text-plum-400" />
          <input className="input !h-12 !rounded-full pl-11" placeholder="Cari nama atau SKU, misalnya mawar" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari item" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip on={!group} onClick={() => setGroup('')}>Semua grup</Chip>
          {GROUPS.map((g) => <Chip key={g} on={group === g} onClick={() => setGroup(g)}>{g}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map(([v, l]) => <Chip key={v} on={ss === v} onClick={() => setSs(v)}>{l}</Chip>)}
        </div>
      </div>

      {err && <Empty title="Gagal memuat" hint={err} />}
      {!items && !err && <div className="space-y-2"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>}
      {items && items.length === 0 && <Empty title="Produk tidak ditemukan" hint="Coba kata kunci lain atau tambah item baru di Kelola Item." />}

      {items && items.length > 0 && (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-line-subtle bg-white md:block">
            <table className="w-full">
              <thead className="bg-cream-100"><tr><th className="th">Item</th><th className="th">Grup</th><th className="th text-right">Stok</th><th className="th">Status</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-line-subtle">
                {items.map((i) => (
                  <tr key={i.id} className="h-[52px] hover:bg-wine-50">
                    <td className="td"><p className="font-medium">{i.product}{i.variant && <span className="font-normal text-plum-500"> · {i.variant}</span>}</p><p className="text-xs text-plum-500">{i.sku}</p></td>
                    <td className="td text-plum-600">{i.item_group}</td>
                    <td className="td text-right font-semibold">{i.track_inventory ? `${i.current_stock} ${i.unit}` : '–'}</td>
                    <td className="td"><StatusBadge status={i.stock_status} /></td>
                    <td className="td text-right"><Link to={`/stok/${i.id}`} className="inline-flex items-center text-[13px] font-medium text-wine-600 hover:underline">Catat pergerakan<ChevronRight size={16} strokeWidth={1.75} /></Link></td>
                  </tr>))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 md:hidden">
            {items.map((i) => (
              <Link key={i.id} to={`/stok/${i.id}`} className="rounded-lg border border-line bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-display text-xl text-wine-700">{i.product}</p><p className="text-xs text-plum-500">{i.sku}{i.variant && ` · ${i.variant}`}</p></div>
                  <StatusBadge status={i.stock_status} />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <p className="font-semibold">{i.track_inventory ? `${i.current_stock} ${i.unit}` : '–'}</p>
                  <span className="inline-flex items-center text-[13px] font-medium">Catat pergerakan<ChevronRight size={16} strokeWidth={1.75} /></span>
                </div>
              </Link>))}
          </div>
        </>)}
    </Page>
  );
}
