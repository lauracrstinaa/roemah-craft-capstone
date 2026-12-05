import { useEffect, useState } from 'react';
import { Minus, Plus, TrendingUp, Wallet } from 'lucide-react';
import api from '../api';
import { Empty, Page, Skeleton, Stat, Tabs } from '../components';
import { monthStart, rupiah, today, weekStart } from '../utils';

const PRESETS = { today: () => [today(), today()], week: () => [weekStart(), today()], month: () => [monthStart(), today()] };

export default function Ringkasan() {
  const [tab, setTab] = useState('month');
  const [range, setRange] = useState({ from: monthStart(), to: today() });
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => {
    setD(null); setErr('');
    api.get('/finance/summary', { params: range }).then((r) => setD(r.data.data)).catch((e) => setErr(e.userMessage));
  }, [range]);
  const pick = (k) => { setTab(k); if (PRESETS[k]) { const [from, to] = PRESETS[k](); setRange({ from, to }); } };
  const max = d ? Math.max(d.total_pemasukan, d.total_pengeluaran, 1) : 1;

  return (
    <Page title="Ringkasan Keuangan" subtitle="Dihitung berbasis kas, tanpa harga pokok produksi.">
      <div className="space-y-3">
        <Tabs value={tab} onChange={pick} items={[['today', 'Hari ini'], ['week', 'Minggu ini'], ['month', 'Bulan ini'], ['custom', 'Kustom']]} />
        {tab === 'custom' && (
          <div className="grid max-w-md grid-cols-2 gap-2">
            <input type="date" className="input" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} aria-label="Dari tanggal" />
            <input type="date" className="input" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} aria-label="Sampai tanggal" />
          </div>)}
      </div>
      {err && <Empty title="Gagal memuat ringkasan" hint={err} />}
      {!d && !err && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div>}
      {d && <>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Stat brand label="Saldo dana" value={rupiah(d.saldo_dana)} icon={Wallet} />
          <Stat label="Total pemasukan" value={rupiah(d.total_pemasukan)} icon={Plus} tone="text-ok-fg" />
          <Stat label="Total pengeluaran" value={rupiah(d.total_pengeluaran)} icon={Minus} tone="text-bad-fg" />
          <Stat label="Estimasi laba/rugi" value={rupiah(d.estimasi_laba_rugi)} icon={TrendingUp} tone={d.estimasi_laba_rugi < 0 ? 'text-bad-fg' : 'text-ok-fg'} />
        </div>
        <p className="text-xs text-plum-500">Modal awal ({rupiah(d.modal_awal)}) tidak dihitung sebagai pemasukan maupun laba.</p>

        <section className="card">
          <h2 className="mb-4">Pemasukan dibanding pengeluaran</h2>
          <div className="space-y-3">
            {[['Pemasukan', d.total_pemasukan, '#3C8C5C'], ['Pengeluaran', d.total_pengeluaran, '#D9708F']].map(([l, v, c]) => (
              <div key={l}>
                <div className="mb-1 flex justify-between text-xs"><span className="text-plum-600">{l}</span><span className="font-semibold">{rupiah(v)}</span></div>
                <div className="h-3 rounded-full bg-cream-200"><div className="h-3 rounded-full transition-all duration-300" style={{ width: `${(v / max) * 100}%`, background: c }} /></div>
              </div>))}
          </div>
        </section>

        {d.by_category.length === 0 ? <Empty title="Belum ada transaksi di periode ini" hint="Saldo tetap menampilkan modal awal ditambah transaksi sebelumnya." /> : (
          <section className="card !p-0 overflow-hidden">
            <div className="p-5 pb-3 md:p-6 md:pb-3"><h2>Rincian per kategori</h2></div>
            <ul className="divide-y divide-line-subtle">{d.by_category.map((c) => (
              <li key={`${c.category_id}${c.type}`} className="flex items-center justify-between px-5 py-3 md:px-6">
                <span>{c.name}</span><b className={c.type === 'income' ? 'text-ok-fg' : 'text-bad-fg'}>{rupiah(c.total)}</b></li>))}</ul>
          </section>)}
      </>}
    </Page>
  );
}
