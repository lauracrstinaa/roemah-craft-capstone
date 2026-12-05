import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import api from '../api';
import { CurrencyInput } from '../CurrencyInput';
import { FieldError, Page } from '../components';
import { useToast } from '../toast';
import { fmtDate, today } from '../utils';

export default function Pengaturan() {
  const toast = useToast();
  const [cats, setCats] = useState([]); const [busy, setBusy] = useState(false);
  const { register, handleSubmit, control, reset, formState: { errors } } = useForm({ defaultValues: { capital_date: today() } });
  useEffect(() => {
    api.get('/finance/capital').then((r) => { const c = r.data.data; if (c) reset({ amount: Number(c.amount), capital_date: fmtDate(c.capital_date), notes: c.notes || '' }); });
    api.get('/finance/categories').then((r) => setCats(r.data.data));
  }, [reset]);
  const onSubmit = async (v) => {
    setBusy(true);
    try { await api.put('/finance/capital', v); toast.success('Modal awal tersimpan'); } catch (e) { toast.error(e.userMessage); } finally { setBusy(false); }
  };
  return (
    <Page title="Modal & Kategori" subtitle="Hanya pemilik yang dapat mengubah modal awal." action={<Link to="/keuangan/ringkasan" className="btn-ghost btn-sm">Lihat ringkasan</Link>}>
      <form onSubmit={handleSubmit(onSubmit)} className="card grid gap-4 md:grid-cols-2">
        <h2 className="md:col-span-2">Modal awal</h2>
        <div><label className="label">Nominal<span className="text-wine-600"> *</span></label>
          <Controller name="amount" control={control} rules={{ required: 'Nominal wajib diisi', min: { value: 1, message: 'Nominal harus lebih dari 0' } }}
            render={({ field }) => <CurrencyInput value={field.value} onChange={field.onChange} className={errors.amount ? 'input-error' : ''} />} />
          <FieldError msg={errors.amount?.message} /></div>
        <div><label className="label">Tanggal setor<span className="text-wine-600"> *</span></label><input type="date" className="input" {...register('capital_date', { required: 'Tanggal wajib diisi' })} /></div>
        <div className="md:col-span-2"><label className="label">Catatan</label><input className="input" {...register('notes')} /></div>
        <div className="md:col-span-2"><button className="btn-primary w-full md:w-auto" disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" />Menyimpan…</> : 'Simpan modal'}</button></div>
      </form>
      <div className="grid gap-4 md:grid-cols-2">
        {['income', 'expense'].map((t) => (
          <section key={t} className="card"><h2 className="mb-3">{t === 'income' ? 'Kategori pemasukan' : 'Kategori pengeluaran'}</h2>
            <div className="flex flex-wrap gap-2">{cats.filter((c) => c.type === t).map((c) => <span key={c.id} className="chip">{c.name}</span>)}</div></section>))}
      </div>
    </Page>
  );
}
