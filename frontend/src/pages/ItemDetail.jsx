import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Loader2, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../api';
import { Empty, FieldError, IconTile, Page, SelectWrap, Skeleton, StatusBadge } from '../components';
import { useToast } from '../toast';
import { fmtDate, today } from '../utils';

const SOURCES = ['Pembelian Supplier', 'Pemakaian Produksi', 'Penjualan', 'Susut/Rusak', 'Stok Opname'];

export default function ItemDetail() {
  const { id } = useParams(); const toast = useToast();
  const [item, setItem] = useState(null); const [moves, setMoves] = useState([]); const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm({ defaultValues: { movement_type: 'in', source: 'Pembelian Supplier', movement_date: today() } });
  const type = watch('movement_type');

  const load = useCallback(() => Promise.all([api.get(`/items/${id}`), api.get(`/items/${id}/movements`)])
    .then(([a, b]) => { setItem(a.data.data); setMoves(b.data.data); }).catch((e) => setErr(e.userMessage)), [id]);
  useEffect(() => { load(); }, [load]);

  const onSubmit = async (v) => {
    setBusy(true);
    try {
      const r = await api.post(`/items/${id}/movements`, { ...v, quantity: Number(v.quantity) });
      toast.success(`Stok berhasil dicatat. ${item.product} sekarang ${r.data.data.stock_after} ${item.unit}.`);
      reset({ ...v, quantity: '', notes: '' }); await load();
    } catch (e) { toast.error(e.userMessage); } finally { setBusy(false); }
  };

  if (err) return <Empty title="Item tidak dapat dimuat" hint={err} />;
  if (!item) return <Skeleton className="h-40" />;
  return (
    <Page title={`${item.product}${item.variant ? ' · ' + item.variant : ''}`}
      action={<Link to="/stok" className="btn-ghost btn-sm"><ArrowLeft size={16} strokeWidth={1.75} />Kembali</Link>}>
      <div className="card flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <IconTile icon={Package} size={56} />
          <div>
            <p className="eyebrow">{item.sku} · {item.item_group}</p>
            {item.track_inventory
              ? <p className="font-display text-[40px] leading-[1.1] text-wine-700">{item.current_stock} <span className="text-base text-plum-500">{item.unit}</span></p>
              : <p className="mt-1 font-semibold">Dibuat sesuai pesanan</p>}
            {item.track_inventory && <p className="text-xs text-plum-500">Stok minimum {item.minimum_stock}</p>}
          </div>
        </div>
        <StatusBadge status={item.stock_status} />
      </div>

      {item.track_inventory && item.status === 'active' && (
        <form onSubmit={handleSubmit(onSubmit)} className="card grid gap-4 md:grid-cols-2">
          <h2 className="md:col-span-2">Catat pergerakan stok</h2>
          <div><label className="label">Tipe</label><SelectWrap>
            <select className="input appearance-none pr-9" {...register('movement_type')}><option value="in">Masuk</option><option value="out">Keluar</option><option value="adjustment">Penyesuaian (+/−)</option></select></SelectWrap></div>
          <div><label className="label">Sumber</label><SelectWrap>
            <select className="input appearance-none pr-9" {...register('source')}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></SelectWrap></div>
          <div><label className="label">Jumlah ({item.unit})</label>
            <input type="number" step="1" className={`input ${errors.quantity ? 'input-error' : ''}`} {...register('quantity', { required: 'Jumlah wajib diisi', validate: (x) => Number(x) !== 0 || 'Jumlah tidak boleh 0' })} />
            <FieldError msg={errors.quantity?.message} /></div>
          <div><label className="label">Tanggal</label><input type="date" max={today()} className="input" {...register('movement_date')} /></div>
          <div className="md:col-span-2"><label className="label">Catatan{type === 'adjustment' && <span className="text-wine-600"> *</span>}</label>
            <input className={`input ${errors.notes ? 'input-error' : ''}`} placeholder="Contoh: bunga layu" {...register('notes', { required: type === 'adjustment' ? 'Catatan wajib diisi untuk penyesuaian' : false })} />
            <FieldError msg={errors.notes?.message} /></div>
          <div className="md:col-span-2"><button className="btn-primary w-full md:w-auto" disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" />Menyimpan…</> : 'Simpan'}</button></div>
        </form>)}

      <section className="card !p-0 overflow-hidden">
        <div className="p-5 pb-3 md:p-6 md:pb-3"><h2>Riwayat pergerakan</h2></div>
        {moves.length === 0 ? <p className="px-6 pb-6 text-plum-500">Belum ada riwayat.</p> : (
          <>
            <table className="hidden w-full md:table">
              <thead className="bg-cream-100"><tr><th className="th">Tanggal</th><th className="th">Sumber</th><th className="th">Catatan</th><th className="th text-right">Jumlah</th><th className="th text-right">Stok</th><th className="th">Oleh</th></tr></thead>
              <tbody className="divide-y divide-line-subtle">{moves.map((m) => (
                <tr key={m.id} className="hover:bg-wine-50"><td className="td">{fmtDate(m.movement_date)}</td><td className="td">{m.source}</td><td className="td text-plum-500">{m.notes || '–'}</td>
                  <td className={`td text-right font-semibold ${m.quantity > 0 ? 'text-ok-fg' : 'text-bad-fg'}`}>{m.quantity > 0 ? '+' : '−'}{Math.abs(m.quantity)}</td>
                  <td className="td text-right text-plum-600">{m.stock_before} → {m.stock_after}</td><td className="td text-plum-500">{m.created_by_name}</td></tr>))}</tbody>
            </table>
            <ul className="divide-y divide-line-subtle md:hidden">{moves.map((m) => (
              <li key={m.id} className="flex justify-between gap-2 px-5 py-3">
                <div><p>{m.source}</p><p className="text-xs text-plum-500">{fmtDate(m.movement_date)}{m.notes && ` · ${m.notes}`}</p></div>
                <div className="text-right"><b className={m.quantity > 0 ? 'text-ok-fg' : 'text-bad-fg'}>{m.quantity > 0 ? '+' : '−'}{Math.abs(m.quantity)}</b><p className="text-xs text-plum-500">{m.stock_before} → {m.stock_after}</p></div>
              </li>))}</ul>
          </>)}
      </section>
    </Page>
  );
}
