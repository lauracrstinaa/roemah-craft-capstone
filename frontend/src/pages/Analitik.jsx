import { Page } from '../components';
import { useEffect, useState } from 'react';
import api from '../api';
import { Empty, Page, Stat } from '../components';
import { rupiah } from '../utils';

function RevenueRanking({ title, rows }) {
  const maximum = Math.max(1, ...rows.map((row) => row.amount));
  return (
    <section className="card space-y-3">
      <h2>{title}</h2>
      {rows.length === 0 && <p>Belum ada penjualan selesai di periode ini.</p>}
      <ul className="space-y-3">
        {rows.map(({ label, amount }) => (
          <li key={label}>
            <div className="flex justify-between gap-3 text-sm"><span>{label}</span><span>{rupiah(amount)}</span></div>
            <div aria-hidden="true" className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream-200">
              <div className="h-full rounded-full bg-wine-600" style={{ width: `${amount / maximum * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BusinessOverview() {
  const [range, setRange] = useState({ start: '', end: '' });
  const [applied, setApplied] = useState({});
  const [state, setState] = useState({ data: null, error: '' });
  const { data, error } = state;

  useEffect(() => {
    const controller = new AbortController();
    api.get('/analytics/overview', { params: applied, signal: controller.signal })
      .then(({ data: { data: result } }) => {
        setState({ data: result, error: '' });
        if (!applied.start) setRange({ start: result.from, end: result.to });
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setState({ data: null, error: requestError.userMessage });
      });
    return () => controller.abort();
  }, [applied]);

  return (
    <>
      <section className="card space-y-4">
        <h2>Ringkasan penjualan dan kas</h2>
        {error && <p role="status">{error}</p>}
        {!data && !error && <p role="status">Memuat ringkasan.</p>}
        {data && (
          <p className="text-sm text-plum-500">
            {data.data_kind === 'demo' ? 'Dataset demo. ' : ''}
            Data tersedia {data.data_from} sampai {data.data_through}.
          </p>
        )}
        {(data || range.start) && (
          <form className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => {
            event.preventDefault();
            setState({ data: null, error: '' });
            setApplied({ ...range });
          }}>
            <label className="text-sm">Tanggal awal<input className="input mt-1 w-full" type="date" required max={range.end || undefined} value={range.start} onChange={(event) => setRange({ ...range, start: event.target.value })} /></label>
            <label className="text-sm">Tanggal akhir<input className="input mt-1 w-full" type="date" required min={range.start || undefined} value={range.end} onChange={(event) => setRange({ ...range, end: event.target.value })} /></label>
            <button className="btn-primary" type="submit">Terapkan filter</button>
          </form>
        )}
      </section>
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Penjualan bersih" value={rupiah(data.sales_net)} />
            <Stat label="Pesanan selesai" value={data.orders.toLocaleString('id-ID')} />
            <Stat label="Kas masuk periode" value={rupiah(data.cash_income)} />
            <Stat label="Kas keluar periode" value={rupiah(data.cash_expense)} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <RevenueRanking title="Penjualan bersih per kanal" rows={data.channels} />
            <RevenueRanking title="Produk terlaris berdasarkan omzet" rows={data.top_products} />
          </div>
        </>
      )}
    </>
  );
}

export default function Analitik() {
  const url = import.meta.env.VITE_DS_DASHBOARD_URL;
  const [forecast, setForecast] = useState({ rows: null, meta: {}, error: '' });

  useEffect(() => {
    const controller = new AbortController();
    api.get('/analytics/predictions', { signal: controller.signal })
      .then((response) => setForecast({ rows: response.data.data, meta: response.data.meta || {}, error: '' }))
      .catch((error) => {
        if (!controller.signal.aborted) {
          setForecast({ rows: null, meta: {}, error: error.userMessage });
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <Page title="Analitik" subtitle="Dashboard dari tim Data Science.">
      <div className="w-full overflow-hidden rounded-xl border border-gray-200 shadow-sm bg-white">
        <iframe
          src="https://roemahcraftdashboard.streamlit.app/?embed=true"
          title="Dashboard Analitik Roemah Craft"
          className="w-full h-[680px] border-0"
          loading="lazy"
        />
      </div>
      <BusinessOverview />
      <section className="card space-y-3">
        <h2>Prediksi stok tujuh hari</h2>
        {forecast.meta.forecast_from && (
          <p className="text-sm text-plum-500">
            {forecast.meta.data_kind === 'demo' ? 'Simulasi. ' : ''}
            Periode {forecast.meta.forecast_from} sampai {forecast.meta.forecast_through}, berdasarkan data hingga {forecast.meta.data_through}.
          </p>
        )}
        {forecast.error && <p role="status">{forecast.error}</p>}
        {!forecast.rows && !forecast.error && <p role="status">Memuat prediksi stok…</p>}
        {forecast.rows?.length === 0 && (
          <Empty title="Belum ada prediksi stok" hint="Prediksi memerlukan minimal empat minggu riwayat pergerakan." />
        )}
        {forecast.rows?.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th scope="col" className="p-2">Produk</th>
                  <th scope="col" className="p-2 text-right">Perkiraan pemakaian</th>
                  <th scope="col" className="p-2 text-right">Saran tambah stok</th>
                </tr>
              </thead>
              <tbody>
                {forecast.rows.map((item) => (
                  <tr key={item.sku} className="border-t border-line">
                    <th scope="row" className="p-2 font-medium">{item.product}<span className="block text-xs text-plum-500">{item.sku}</span></th>
                    <td className="p-2 text-right">{item.prediksi_pakai_minggu_depan.toLocaleString('id-ID')} {item.unit}</td>
                    <td className="p-2 text-right">{item.saran_restock.toLocaleString('id-ID')} {item.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {url && (
        <iframe title="Dashboard DS lanjutan" src={url} loading="lazy"
          className="h-[calc(100vh-14.5rem)] w-full rounded-lg border border-line bg-white" />
      )}
    </Page>
  );
}
