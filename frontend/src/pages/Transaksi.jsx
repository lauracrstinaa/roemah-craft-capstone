import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Loader2, Trash2 } from 'lucide-react';
import api from '../api';
import { CurrencyInput } from '../CurrencyInput';
import { Badge, Empty, FieldError, Page, SelectWrap, Skeleton } from '../components';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import { fmtDate, rupiah, today } from '../utils';

export default function Transaksi() {
  const { user } = useAuth(); const toast = useToast();
  const [cats, setCats] = useState([]); const [rows, setRows] = useState(null); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ from: '', to: '', type: '', category: '' });
  const { register, handleSubmit, watch, reset, control, setValue, formState: { errors } } = useForm({ defaultValues: { type: 'income', transaction_date: today() } });
  const type = watch('type');

  useEffect(() => { api.get('/finance/categories').then((r) => setCats(r.data.data)); }, []);
  const load = useCallback(() => {
    setRows(null);
    const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
    api.get('/finance/transactions', { params }).then((r) => setRows(r.data.data)).catch((e) => toast.error(e.userMessage));
  }, [f, toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setValue('category_id', ''); }, [type, setValue]);

  const onSubmit = async (v) => {
    setBusy(true);
    try {
      await api.post('/finance/transactions', { ...v, category_id: Number(v.category_id), payment_method: v.payment_method || undefined });
      toast.success('Transaksi berhasil dicatat'); reset({ type: v.type, transaction_date: v.transaction_date }); load();
    } catch (e) { toast.error(e.userMessage); } finally { setBusy(false); }
  };
  const del = async (t) => {
    if (!window.confirm('Hapus transaksi ini?')) return;
    try { await api.delete(`/finance/transactions/${t.id}`); toast.success('Transaksi dihapus'); load(); } catch (e) { toast.error(e.userMessage); }
  };
  const sign = (t) => (t.type === 'income' ? '+' : '−');

  return (
    <Page title="Transaksi Keuangan" subtitle="Catat pemasukan dan pengeluaran toko.">
      <form onSubmit={handleSubmit(onSubmit)} className="card grid gap-4 md:grid-cols-2">
        <div className="inline-flex gap-1 rounded-full bg-wine-100 p-1 md:col-span-2 md:w-fit">
          {[['income', 'Pemasukan'], ['expense', 'Pengeluaran']].map(([v, l]) => (
            <label key={v} className={`inline-flex h-8 cursor-pointer items-center rounded-full px-5 text-sm font-medium transition ${type === v ? 'bg-white text-wine-600 shadow-xs' : 'text-plum-600'}`}>
              <input type="radio" value={v} className="sr-only" {...register('type')} />{l}</label>))}
        </div>
        <div><label className="label">Tanggal<span className="text-wine-600"> *</span></label><input type="date" max={today()} className="input" {...register('transaction_date', { required: 'Tanggal wajib diisi' })} /><FieldError msg={errors.transaction_date?.message} /></div>
        <div><label className="label">Kategori<span className="text-wine-600"> *</span></label>
          <SelectWrap><select className={`input appearance-none pr-9 ${errors.category_id ? 'input-error' : ''}`} {...register('category_id', { required: 'Kategori wajib dipilih' })}><option value="">Pilih kategori</option>
            {cats.filter((c) => c.type === type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></SelectWrap>
          <FieldError msg={errors.category_id?.message} /></div>
        <div><label className="label">Nominal<span className="text-wine-600"> *</span></label>
          <Controller name="amount" control={control} rules={{ required: 'Nominal wajib diisi', min: { value: 1, message: 'Nominal harus lebih dari 0' } }}
            render={({ field }) => <CurrencyInput value={field.value} onChange={field.onChange} className={errors.amount ? 'input-error' : ''} />} />
          <FieldError msg={errors.amount?.message} /></div>
        <div><label className="label">Metode bayar (opsional)</label>
          <SelectWrap><select className="input appearance-none pr-9" {...register('payment_method')}><option value="">Tidak dipilih</option><option>Cash</option><option>Transfer Bank</option><option>QRIS</option><option>E-Wallet</option></select></SelectWrap></div>
        <div className="md:col-span-2"><label className="label">Keterangan</label><input className="input" {...register('description')} /></div>
        <div className="md:col-span-2"><button className="btn-primary w-full md:w-auto" disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" />Menyimpan…</> : 'Simpan transaksi'}</button></div>
      </form>

      <div className="grid gap-2 md:grid-cols-4">
        <input type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="Dari tanggal" />
        <input type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="Sampai tanggal" />
        <SelectWrap><select className="input appearance-none pr-9" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, category: '' })} aria-label="Tipe"><option value="">Semua tipe</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option></select></SelectWrap>
        <SelectWrap><select className="input appearance-none pr-9" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Kategori"><option value="">Semua kategori</option>
          {cats.filter((c) => !f.type || c.type === f.type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></SelectWrap>
      </div>

      {!rows && <div className="space-y-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>}
      {rows && rows.length === 0 && <Empty title="Belum ada transaksi" hint="Catat pemasukan atau pengeluaran lewat formulir di atas." />}
      {rows && rows.length > 0 && (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-line-subtle bg-white md:block">
            <table className="w-full">
              <thead className="bg-cream-100"><tr><th className="th">Tanggal</th><th className="th">Kategori</th><th className="th">Tipe</th><th className="th">Keterangan</th><th className="th text-right">Nominal</th>{user.role === 'owner' && <th className="th" />}</tr></thead>
              <tbody className="divide-y divide-line-subtle">{rows.map((t) => (
                <tr key={t.id} className="h-[52px] hover:bg-wine-50">
                  <td className="td">{fmtDate(t.transaction_date)}</td><td className="td font-medium">{t.category_name}</td><td className="td"><Badge kind={t.type} /></td>
                  <td className="td text-plum-500">{t.description || '–'}{t.payment_method && ` · ${t.payment_method}`}</td>
                  <td className={`td text-right font-semibold ${t.type === 'income' ? 'text-ok-fg' : 'text-bad-fg'}`}>{sign(t)}{rupiah(t.amount)}</td>
                  {user.role === 'owner' && <td className="td text-right"><button onClick={() => del(t)} aria-label="Hapus transaksi" className="rounded-full p-2 text-bad-fg hover:bg-bad-bg"><Trash2 size={16} strokeWidth={1.75} /></button></td>}
                </tr>))}</tbody>
            </table>
          </div>
          <div className="grid gap-3 md:hidden">{rows.map((t) => (
            <div key={t.id} className="rounded-lg border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-2"><div><p className="font-medium">{t.category_name}</p><p className="text-xs text-plum-500">{fmtDate(t.transaction_date)} · {t.description || '–'}</p></div><Badge kind={t.type} /></div>
              <div className="mt-2 flex items-center justify-between"><b className={`text-lg ${t.type === 'income' ? 'text-ok-fg' : 'text-bad-fg'}`}>{sign(t)}{rupiah(t.amount)}</b>
                {user.role === 'owner' && <button onClick={() => del(t)} aria-label="Hapus transaksi" className="rounded-full p-2 text-bad-fg hover:bg-bad-bg"><Trash2 size={16} strokeWidth={1.75} /></button>}</div>
            </div>))}</div>
        </>)}
    </Page>
  );
}
