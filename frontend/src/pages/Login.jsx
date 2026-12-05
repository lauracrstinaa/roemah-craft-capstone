import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Flower2, Loader2 } from 'lucide-react';
import { useAuth } from '../auth';
import { FieldError, IconTile } from '../components';
import buket from '../assets/buket.webp';

export default function Login() {
  const { user, login } = useAuth();
  const [err, setErr] = useState(sessionStorage.getItem('flash') || '');
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm();
  if (user) return <Navigate to="/" replace />;
  const onSubmit = async (v) => {
    setBusy(true); setErr(''); sessionStorage.removeItem('flash');
    try { await login(v.username, v.password); } catch (e) { setErr(e.userMessage); } finally { setBusy(false); }
  };
  return (
    <div className="grid min-h-screen bg-cream-100 lg:grid-cols-2">
      <div className="hidden p-8 lg:block">
        <div className="relative flex h-full flex-col overflow-hidden rounded-2xl bg-wine-100 p-10">
          <span className="flex items-center gap-2 font-display text-[28px] text-wine-600"><Flower2 size={26} strokeWidth={1.75} />Roemah Craft</span>
          <h1 className="mt-12 max-w-lg font-display text-[52px] font-normal leading-[1.05] tracking-tight text-wine-700">Stok dan kas toko bunga, tertata rapi.</h1>
          <p className="mt-4 max-w-md text-base text-plum-600">Catat stok masuk dan keluar, pantau saldo, dan lihat bahan yang hampir habis dalam satu tempat.</p>
          {/* Area gambar terpisah dari teks, jadi buket tidak pernah menimpa tulisan */}
          <div className="relative -mb-10 -mr-10 mt-8 min-h-[180px] flex-1">
            <img src={buket} alt="" aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-full max-h-[400px] w-auto max-w-[70%] select-none object-contain object-right-bottom" />
            <p className="absolute bottom-10 left-0 text-xs text-plum-500">Sistem internal Roemah Craft, Bekasi.</p>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center p-4 md:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="card w-full max-w-sm space-y-4 !p-6 shadow-sm">
          <div className="space-y-3">
            <IconTile icon={Flower2} size={48} />
            <h2>Masuk</h2>
            <p className="text-plum-500">Gunakan akun yang diberikan pemilik toko.</p>
          </div>
          {err && <p className="rounded-md bg-bad-bg p-3 text-sm text-bad-fg" role="alert">{err}</p>}
          <div>
            <label className="label" htmlFor="u">Username</label>
            <input id="u" className={`input ${errors.username ? 'input-error' : ''}`} autoComplete="username" {...register('username', { required: 'Username wajib diisi' })} />
            <FieldError msg={errors.username?.message} />
          </div>
          <div>
            <label className="label" htmlFor="p">Password</label>
            <input id="p" type="password" className={`input ${errors.password ? 'input-error' : ''}`} autoComplete="current-password" {...register('password', { required: 'Password wajib diisi' })} />
            <FieldError msg={errors.password?.message} />
          </div>
          <button className="btn-primary w-full" disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" />Memproses…</> : 'Masuk'}</button>
        </form>
      </div>
    </div>
  );
}
