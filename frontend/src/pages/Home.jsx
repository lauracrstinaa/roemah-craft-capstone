import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Receipt, TrendingUp, Wallet } from 'lucide-react';
import api from '../api';
import { useAuth } from '../auth';
import { ArrowButton, Badge, Empty, Page, Skeleton, Stat, StatusBadge } from '../components';
import { fmtDate, rupiah } from '../utils';
import bungaTepi from '../assets/bunga-tepi.webp';

export default function Home() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.get('/dashboard/overview').then((r) => setD(r.data.data)).catch((e) => setErr(e.userMessage)); }, []);

  const hero = (
    <section className="relative overflow-hidden rounded-2xl bg-wine-100 p-6 md:px-10 md:py-8">
      {/* Bunga di kanan, memudar ke kiri supaya menyatu dengan panel */}
      <img src={bungaTepi} alt="" aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-56 select-none object-cover object-top md:block lg:w-64"
        style={{ maskImage: 'linear-gradient(to right, transparent, #000 45%)', WebkitMaskImage: 'linear-gradient(to right, transparent, #000 45%)' }} />
      <div className="relative max-w-xl md:pr-8">
        <p className="eyebrow">Ringkasan hari ini</p>
        <h1 className="mt-2 !text-[32px] md:!text-[40px]">Halo, {user.name}.</h1>
        <p className="mt-2 text-plum-600">Pantau saldo, stok yang menipis, dan transaksi terbaru toko Anda.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ArrowButton to="/keuangan/transaksi">Catat Transaksi</ArrowButton>
          <Link to="/stok" className="btn-ghost h-12">Catat Stok</Link>
        </div>
      </div>
    </section>
  );

  if (err) return <Page title="Beranda" hideTitle>{hero}<Empty title="Gagal memuat beranda" hint={err} /></Page>;
  if (!d) return <Page title="Beranda" hideTitle>{hero}<div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div></Page>;

  return (
    <Page title="Beranda" hideTitle>
      {hero}
      <div className="grid gap-4 md:grid-cols-3">
        <Stat brand label="Saldo dana" value={rupiah(d.saldo_dana)} icon={Wallet} />
        <Stat label="Laba bulan ini" value={rupiah(d.laba_bulan_ini)} icon={TrendingUp} tone={d.laba_bulan_ini < 0 ? 'text-bad-fg' : 'text-ok-fg'} />
        <Stat label="Stok menipis" value={`${d.low_stock_count} item`} icon={AlertTriangle} tone={d.low_stock_count ? 'text-warn-fg' : 'text-wine-700'} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex items-center justify-between"><h2>Perlu segera dibeli</h2><Link to="/stok" className="text-[13px] font-medium text-wine-600 hover:underline">Lihat semua</Link></div>
          {d.low_stock_items.length === 0 ? <p className="text-plum-500">Semua stok aman.</p> : (
            <ul className="divide-y divide-line-subtle">{d.low_stock_items.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-3">
                <Link to={`/stok/${i.id}`} className="min-w-0 hover:text-wine-600">
                  <p className="truncate font-semibold">{i.product} {i.variant || ''}</p>
                  <p className="text-xs text-plum-500">{i.current_stock} dari minimum {i.minimum_stock} {i.unit}</p>
                </Link>
                <StatusBadge status={i.stock_status} />
              </li>))}</ul>)}
        </section>
        <section className="card">
          <div className="mb-3 flex items-center justify-between"><h2>Transaksi terakhir</h2><Link to="/keuangan/transaksi" className="text-[13px] font-medium text-wine-600 hover:underline">Lihat semua</Link></div>
          {d.recent_transactions.length === 0 ? <Empty title="Belum ada transaksi" hint="Mulai dengan mencatat pemasukan atau pengeluaran." /> : (
            <ul className="divide-y divide-line-subtle">{d.recent_transactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full ${t.type === 'income' ? 'bg-ok-bg text-ok-fg' : 'bg-bad-bg text-bad-fg'}`}>
                    {t.type === 'income' ? <ArrowUpRight size={18} strokeWidth={1.75} /> : <ArrowDownRight size={18} strokeWidth={1.75} />}
                  </span>
                  <div><p className="font-medium">{t.category_name}</p><p className="text-xs text-plum-500">{fmtDate(t.transaction_date)}</p></div>
                </div>
                <b className={t.type === 'income' ? 'text-ok-fg' : 'text-bad-fg'}>{t.type === 'income' ? '+' : '−'}{rupiah(t.amount)}</b>
              </li>))}</ul>)}
        </section>
      </div>
    </Page>
  );
}
