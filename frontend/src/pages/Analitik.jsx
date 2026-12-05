import { useEffect, useState } from 'react';
import api from '../api';
import { Empty, Page, Skeleton } from '../components';

export default function Analitik() {
  const [pred, setPred] = useState(null); const [down, setDown] = useState(false);
  const url = import.meta.env.VITE_DS_DASHBOARD_URL;
  useEffect(() => { api.get('/analytics/predictions').then((r) => setPred(r.data.data)).catch(() => setDown(true)); }, []);
  return (
    <Page title="Analitik" subtitle="Dashboard dan prediksi dari tim Data Science.">
      {url ? <iframe title="Dashboard DS" src={url} className="h-[70vh] w-full rounded-lg border border-line bg-white" /> : <Empty title="Analitik sedang tidak tersedia" hint="Dashboard DS belum dikonfigurasi." />}
      <section className="card"><h2 className="mb-3">Prediksi</h2>
        {down ? <p className="text-plum-500">Analitik sedang tidak tersedia.</p> : !pred ? <Skeleton /> : <PredTable data={pred} />}</section>
    </Page>
  );
}

// Kontrak DS bebas bentuk: array objek -> tabel; bentuk lain -> JSON (cadangan).
const label = (k) => k.replace(/_/g, ' ');
function PredTable({ data }) {
  if (!Array.isArray(data) || !data.length || typeof data[0] !== 'object') {
    return Array.isArray(data) && !data.length ? <p className="text-plum-500">Belum ada prediksi.</p> : <pre className="overflow-auto text-xs">{JSON.stringify(data, null, 2)}</pre>;
  }
  const cols = Object.keys(data[0]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-line-subtle">{cols.map((c) => <th key={c} className={`th ${typeof data[0][c] === 'number' ? 'text-right' : ''}`}>{label(c)}</th>)}</tr></thead>
        <tbody>{data.map((r, i) => (
          <tr key={i} className="border-b border-line-subtle last:border-0 hover:bg-wine-50">
            {cols.map((c) => {
              const v = r[c]; const num = typeof v === 'number';
              const warn = c === 'saran_restock' && num && v > 0;
              return <td key={c} className={`td ${num ? 'text-right tabular-nums' : ''} ${warn ? 'font-semibold text-bad-fg' : ''}`}>{num ? v.toLocaleString('id-ID') : String(v ?? '–')}</td>;
            })}
          </tr>))}</tbody>
      </table>
    </div>
  );
}
