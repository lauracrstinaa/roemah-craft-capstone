import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Loader2, PowerOff } from 'lucide-react';
import api from '../api';
import { Empty, FieldError, Page, SelectWrap } from '../components';
import { useToast } from '../toast';

const GROUPS = ['Buket', 'Bloombox', 'Bunga Satuan', 'Jasa Dekorasi', 'Sewa Perlengkapan Acara', 'Bahan Pendukung'];
const UNITS = ['pcs', 'tangkai', 'lembar', 'pak', 'ikat', 'meter', 'paket'];

export default function KelolaItem() {
  const toast = useToast();
  const [items, setItems] = useState([]); const [busy, setBusy] = useState(false);
  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm({ defaultValues: { track_inventory: true, item_group: 'Bahan Pendukung', unit: 'pcs' } });
  const track = watch('track_inventory');
  const load = () => api.get('/items').then((r) => setItems(r.data.data));
  useEffect(() => { load(); }, []);

  const onSubmit = async (v) => {
    setBusy(true);
    const body = { ...v, opening_stock: track ? Number(v.opening_stock || 0) : undefined, minimum_stock: track ? Number(v.minimum_stock || 0) : undefined };
    try {
      await api.post('/items', body); toast.success('Item berhasil ditambahkan');
      reset({ track_inventory: true, item_group: v.item_group, unit: v.unit }); load();
    } catch (e) { toast.error(e.userMessage); } finally { setBusy(false); }
  };
  const deactivate = async (i) => {
    if (!window.confirm(`Nonaktifkan ${i.product}? Riwayatnya tetap tersimpan.`)) return;
    try { await api.patch(`/items/${i.id}`, { status: 'inactive' }); toast.success('Item dinonaktifkan'); load(); } catch (e) { toast.error(e.userMessage); }
  };
  return (
    <Page title="Kelola Item" subtitle="Tambah atau nonaktifkan produk dan bahan." action={<Link to="/stok" className="btn-ghost btn-sm">Ke Cek Stok</Link>}>
      <form onSubmit={handleSubmit(onSubmit)} className="card grid gap-4 md:grid-cols-2">
        <h2 className="md:col-span-2">Tambah item baru</h2>
        <div><label className="label">Nama<span className="text-wine-600"> *</span></label><input className={`input ${errors.product ? 'input-error' : ''}`} {...register('product', { required: 'Nama wajib diisi' })} /><FieldError msg={errors.product?.message} /></div>
        <div><label className="label">SKU<span className="text-wine-600"> *</span></label><input className={`input ${errors.sku ? 'input-error' : ''}`} {...register('sku', { required: 'SKU wajib diisi' })} /><FieldError msg={errors.sku?.message} /></div>
        <div><label className="label">Varian</label><input className="input" {...register('variant')} /></div>
        <div><label className="label">Grup</label><SelectWrap><select className="input appearance-none pr-9" {...register('item_group')}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></SelectWrap></div>
        <div><label className="label">Satuan</label><SelectWrap><select className="input appearance-none pr-9" {...register('unit')}>{UNITS.map((g) => <option key={g}>{g}</option>)}</select></SelectWrap></div>
        <label className="flex h-11 items-center gap-3 self-end text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-wine-600" {...register('track_inventory')} />Lacak stok item ini</label>
        {track && <>
          <div><label className="label">Stok awal</label><input type="number" min="0" className="input" {...register('opening_stock')} /></div>
          <div><label className="label">Stok minimum</label><input type="number" min="0" className="input" {...register('minimum_stock')} /></div></>}
        <div className="md:col-span-2"><button className="btn-primary w-full md:w-auto" disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" />Menyimpan…</> : 'Tambah item'}</button></div>
      </form>
      {items.length === 0 ? <Empty title="Belum ada item" hint="Tambahkan produk atau bahan pertama di atas." /> : (
        <div className="card !p-0 overflow-hidden"><ul className="divide-y divide-line-subtle">{items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="min-w-0"><p className="truncate font-medium">{i.product}{i.variant && <span className="font-normal text-plum-500"> · {i.variant}</span>}</p><p className="text-xs text-plum-500">{i.sku}</p></div>
            <button className="btn-ghost btn-sm shrink-0" onClick={() => deactivate(i)}><PowerOff size={14} strokeWidth={1.75} />Nonaktifkan</button>
          </li>))}</ul></div>)}
    </Page>
  );
}
