import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bot, Info, Loader2, RotateCcw, Send, Smile, Frown } from 'lucide-react';
import api from '../api';
import { Badge, Empty, IconTile, Page, SelectWrap, Skeleton, Stat, Tabs } from '../components';
import { useToast } from '../toast';

export default function Asisten() {
  const toast = useToast();
  const [tab, setTab] = useState('keluhan'); const [health, setHealth] = useState(null);
  const [complaints, setComplaints] = useState(null); const [convs, setConvs] = useState(null); const [sent, setSent] = useState(null);
  const loadConvs = () => api.get('/ai/conversations').then((r) => setConvs(r.data.data)).catch(() => setConvs([]));
  const loadC = () => api.get('/ai/complaints').then((r) => setComplaints(r.data.data)).catch((e) => toast.error(e.userMessage));
  useEffect(() => {
    api.get('/health').then((r) => setHealth(r.data.data.ai_service)).catch(() => setHealth('bermasalah'));
    loadC();
    loadConvs();
    api.get('/ai/sentiment/summary').then((r) => setSent(r.data.data)).catch(() => setSent(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const update = async (c, body) => {
    try { await api.patch(`/ai/complaints/${c.id}`, body); toast.success('Keluhan diperbarui'); loadC(); } catch (e) { toast.error(e.userMessage); }
  };
  return (
    <Page title="Asisten AI" subtitle="Pantau keluhan dan percakapan pelanggan dari bot.">
      {health === 'bermasalah' && (
        <p className="flex items-center gap-2 rounded-md bg-warn-bg p-3 text-sm text-warn-fg" role="alert"><AlertTriangle size={18} strokeWidth={1.75} className="shrink-0" />Layanan AI sedang bermasalah. Bot membalas pelanggan dengan pesan cadangan. Data riwayat tetap bisa dilihat.</p>)}
      {health === 'not_configured' && (
        <p className="flex items-center gap-2 rounded-md bg-info-bg p-3 text-sm text-info-fg" role="status"><Info size={18} strokeWidth={1.75} className="shrink-0" />Layanan AI belum dihubungkan, jadi semua pesan dibalas dengan pesan cadangan. Hubungi tim teknis untuk mengisi alamat layanan AI.</p>)}
      <Tabs value={tab} onChange={setTab} items={[['keluhan', 'Keluhan'], ['riwayat', 'Riwayat Chat'], ['sentimen', 'Sentimen'], ['uji', 'Uji Asisten']]} />

      {tab === 'keluhan' && (!complaints ? <Skeleton className="h-24" /> : complaints.length === 0 ? <Empty title="Belum ada keluhan" hint="Keluhan pelanggan dari bot akan muncul di sini." /> : (
        <div className="space-y-3">{complaints.map((c) => (
          <article key={c.id} className="card space-y-3">
            <div className="flex items-start justify-between gap-3"><p className="font-semibold">“{c.message}”</p><Badge kind={c.status} /></div>
            <p className="text-plum-500">Jawaban bot: {c.response}</p>
            <div className="grid gap-2 md:grid-cols-[180px_1fr]">
              <SelectWrap><select className="input appearance-none pr-9" value={c.status} onChange={(e) => update(c, { status: e.target.value })} aria-label="Status keluhan"><option value="baru">Baru</option><option value="diproses">Diproses</option><option value="selesai">Selesai</option></select></SelectWrap>
              <input className="input" placeholder="Catatan tindak lanjut" defaultValue={c.owner_note || ''} onBlur={(e) => e.target.value !== (c.owner_note || '') && update(c, { owner_note: e.target.value })} />
            </div>
          </article>))}</div>))}

      {tab === 'riwayat' && (!convs ? <Skeleton className="h-24" /> : convs.length === 0 ? <Empty title="Belum ada percakapan" hint="Riwayat chat pelanggan akan tersimpan di sini." /> : (
        <div className="space-y-5">{convs.map((v) => (
          <div key={v.id} className="space-y-2">
            <div className="w-fit max-w-[85%] rounded-[16px_16px_16px_4px] bg-cream-200 px-4 py-3">{v.message}</div>
            {v.response && <div className="ml-auto w-fit max-w-[85%] rounded-[16px_16px_4px_16px] bg-wine-100 px-4 py-3">{v.response}</div>}
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-plum-500">
              <span>{v.created_at && String(v.created_at).slice(0, 16).replace('T', ' ')} · {v.channel === 'web' ? 'Uji (web)' : v.channel === 'telegram' ? 'Telegram' : v.channel}</span>
              <Meta m={v} />
            </div>
          </div>))}</div>))}

      {tab === 'sentimen' && (!sent || sent.total === 0 ? <Empty title="Belum ada data sentimen" hint="Panel ini terisi setelah pelanggan mulai berinteraksi." /> : (
        <div className="grid gap-4 md:grid-cols-2">
          <Stat label="Positif" value={`${sent.persen_positif}% (${sent.positif})`} icon={Smile} tone="text-ok-fg" />
          <Stat label="Negatif" value={`${sent.persen_negatif}% (${sent.negatif})`} icon={Frown} tone="text-bad-fg" />
        </div>))}

      {tab === 'uji' && <Playground onSent={loadConvs} />}
    </Page>
  );
}

const INTENT = { informasi_produk: 'Info produk', cara_pemesanan: 'Cara pemesanan', keluhan: 'Keluhan', informasi_usaha: 'Info toko' };
const STATUS = {
  success: ['Berhasil', 'bg-ok-bg text-ok-fg'],
  fallback: ['Pesan cadangan', 'bg-warn-bg text-warn-fg'],
  error: ['Error', 'bg-bad-bg text-bad-fg'],
};
const RESPONSE_MODE = { generated: 'Gen AI dengan rujukan', reference: 'Jawaban dari rujukan', template: 'Balasan standar' };
const CONTOH = ['Berapa harga buket snack?', 'Bagaimana cara pesan dan bayarnya?', 'Toko buka jam berapa?', 'Bunga yang saya terima sudah layu'];
// Keterangan hasil AI: intent (bahasa sehari-hari) + keyakinan, sentimen, status, latensi
const Meta = ({ m }) => (
  <>
    {m.intent && <Chip className="bg-wine-100 text-wine-700">{INTENT[m.intent] || m.intent}{m.intent_confidence != null && ` · ${Math.round(m.intent_confidence * 100)}% skor intent`}</Chip>}
    {m.sentiment && <Badge kind={m.sentiment} />}
    {STATUS[m.status] && <Chip className={STATUS[m.status][1]}>{STATUS[m.status][0]}</Chip>}
    {RESPONSE_MODE[m.response_mode] && <span className="text-xs text-plum-500">{RESPONSE_MODE[m.response_mode]}</span>}
    {m.latency_ms != null && <span className="text-xs text-plum-500">{(m.latency_ms / 1000).toFixed(1)} dtk</span>}
  </>
);
const Chip = ({ className, children }) => <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium ${className}`}>{children}</span>;

// Playground (F-22): owner mengetes asisten seperti pelanggan. Pesan uji tersimpan dengan kanal "web",
// tidak masuk inbox Keluhan dan tidak dihitung di Sentimen.
function Playground({ onSent }) {
  const [log, setLog] = useState([]); const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [log, busy]);

  const send = async (msg) => {
    const message = (msg ?? text).trim();
    if (!message || busy) return;
    setText(''); setBusy(true);
    setLog((l) => [...l, { me: true, text: message }]);
    try {
      const r = await api.post('/ai/playground', { message });
      setLog((l) => [...l, { me: false, ...r.data.data }]);
      onSent?.();
    } catch (e) {
      setLog((l) => [...l, { me: false, failed: true, response: e.userMessage }]);
    } finally { setBusy(false); }
  };

  return (
    <section className="card space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <IconTile icon={Bot} />
          <div>
            <h2>Uji Asisten</h2>
            <p className="mt-1 max-w-xl text-sm text-plum-500">Ketik pertanyaan seperti pelanggan untuk melihat jawaban dan cara asisten memahaminya. Pesan uji tidak masuk Keluhan dan tidak dihitung di Sentimen.</p>
          </div>
        </div>
        {log.length > 0 && <button className="btn-ghost h-9 shrink-0 px-2.5 text-sm md:px-4" onClick={() => setLog([])} aria-label="Bersihkan"><RotateCcw size={16} strokeWidth={1.75} /><span className="hidden md:inline">Bersihkan</span></button>}
      </div>

      <div className="max-h-[55vh] min-h-[200px] space-y-4 overflow-y-auto rounded-lg bg-cream-100 p-4">
        {log.length === 0 && !busy && (
          <div className="flex h-full min-h-[168px] flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-plum-500">Mulai dengan salah satu contoh:</p>
            <div className="flex flex-wrap justify-center gap-2">
              {CONTOH.map((c) => <button key={c} className="chip" onClick={() => send(c)}>{c}</button>)}
            </div>
          </div>
        )}
        {log.map((m, i) => m.me ? (
          <div key={i} className="ml-auto w-fit max-w-[85%] rounded-[16px_16px_4px_16px] bg-wine-600 px-4 py-3 text-white">{m.text}</div>
        ) : (
          <div key={i} className="max-w-[85%] space-y-2">
            <div className={`w-fit rounded-[16px_16px_16px_4px] px-4 py-3 ${m.failed ? 'bg-bad-bg text-bad-fg' : 'bg-white shadow-xs'}`}>{m.response}</div>
            {!m.failed && <div className="flex flex-wrap items-center gap-1.5"><Meta m={m} /></div>}
          </div>
        ))}
        {busy && <div className="flex w-fit items-center gap-2 rounded-[16px_16px_16px_4px] bg-white px-4 py-3 text-sm text-plum-500 shadow-xs"><Loader2 size={16} className="animate-spin" />Asisten sedang mengetik…</div>}
        <div ref={end} />
      </div>

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000}
          placeholder="Tulis pertanyaan pelanggan…" aria-label="Pesan uji" disabled={busy} />
        <button className="btn-primary h-11 shrink-0 px-5" disabled={busy || !text.trim()} aria-label="Kirim"><Send size={16} strokeWidth={1.75} /><span className="hidden sm:inline">Kirim</span></button>
      </form>
    </section>
  );
}
