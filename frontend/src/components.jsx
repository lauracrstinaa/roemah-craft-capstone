import { ArrowUpRight, CheckCircle2, ChevronDown, Flower2, Scissors, AlertTriangle, XCircle, Plus, Minus, SlidersHorizontal, Inbox } from 'lucide-react';
import { Link } from 'react-router-dom';

const ICON = { strokeWidth: 1.75 };

/** Kotak ikon: persegi membulat tint wine dengan ikon outline (gaya ikon buku referensi). */
export const IconTile = ({ icon: Icon, size = 40, tone = 'wine' }) => {
  const tones = { wine: 'bg-wine-100 text-wine-600', ok: 'bg-ok-bg text-ok-fg', warn: 'bg-warn-bg text-warn-fg', info: 'bg-info-bg text-info-fg' };
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl ${tones[tone]}`} style={{ width: size, height: size }}>
      <Icon size={size * 0.5} {...ICON} />
    </span>
  );
};

export const Skeleton = ({ className = 'h-16' }) => <div className={`skeleton rounded-sm ${className}`} />;

export const Empty = ({ title, hint, children }) => (
  <div className="card flex flex-col items-center py-10 text-center">
    <IconTile icon={Flower2} size={56} />
    <p className="mt-4 text-lg font-semibold">{title}</p>
    {hint && <p className="mt-1 max-w-sm text-plum-500">{hint}</p>}
    {children && <div className="mt-4">{children}</div>}
  </div>
);

export const FieldError = ({ msg }) => (msg ? <p className="mt-1.5 text-xs text-bad-fg" role="alert">{msg}</p> : null);

const BADGE = {
  aman: ['Aman', 'bg-ok-bg text-ok-fg', CheckCircle2],
  menipis: ['Menipis', 'bg-warn-bg text-warn-fg', AlertTriangle],
  habis: ['Habis', 'bg-bad-bg text-bad-fg', XCircle],
  tidak_dilacak: ['Dibuat sesuai pesanan', 'bg-cream-200 text-plum-600', Scissors],
  income: ['Pemasukan', 'bg-ok-bg text-ok-fg', Plus],
  expense: ['Pengeluaran', 'bg-bad-bg text-bad-fg', Minus],
  baru: ['Baru', 'bg-wine-100 text-wine-600', Inbox],
  diproses: ['Diproses', 'bg-warn-bg text-warn-fg', SlidersHorizontal],
  selesai: ['Selesai', 'bg-ok-bg text-ok-fg', CheckCircle2],
  positif: ['Positif', 'bg-ok-bg text-ok-fg', CheckCircle2],
  negatif: ['Negatif', 'bg-bad-bg text-bad-fg', XCircle],
};
export const Badge = ({ kind }) => {
  const [t, c, Icon] = BADGE[kind] || BADGE.aman;
  return (
    <span className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium ${c}`}>
      <Icon size={14} {...ICON} />{t}
    </span>
  );
};
export const StatusBadge = ({ status }) => <Badge kind={status} />;

export const Stat = ({ label, value, tone, icon, brand }) => (
  <div style={{ containerType: 'inline-size' }} className={`flex min-w-0 flex-col justify-between gap-4 rounded-lg border p-5 ${brand ? 'border-wine-600 bg-wine-600 text-white' : 'border-line-subtle bg-white shadow-xs'}`}>
    <div className="flex items-center justify-between gap-3">
      <p className={`eyebrow min-w-0 ${brand ? '!text-wine-100' : ''}`}>{label}</p>
      {icon && <span className="shrink-0"><IconTile icon={icon} tone="wine" /></span>}
    </div>
    {/* Satu baris selalu: font mengecil mengikuti lebar kartu (cqi) & panjang teks, maks 32px */}
    <p style={{ fontSize: `min(32px, calc(100cqi / ${Math.max(String(value).length, 6) * 0.72}))` }}
      className={`whitespace-nowrap font-display font-normal leading-[1.1] tracking-tight tabular-nums ${brand ? 'text-white' : tone || 'text-wine-700'}`}>{value}</p>
  </div>
);

// hideTitle: untuk halaman yang judulnya sudah ada di hero (mis. Beranda), supaya tidak dobel
export const Page = ({ title, children, action, subtitle, hideTitle }) => (
  <div className="mx-auto w-full max-w-[1280px] space-y-6">
    {!hideTitle && (
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>{title}</h1>
          {subtitle && <p className="mt-1 text-plum-500">{subtitle}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </div>
);

/** Tombol pil putih + lingkaran wine berisi panah (aksi utama). */
export const ArrowButton = ({ to, onClick, children, type = 'button' }) => {
  const inner = (
    <>
      <span className="pl-7 pr-14 text-sm font-medium">{children}</span>
      <span className="absolute right-0 top-0 inline-flex h-12 w-12 items-center justify-center rounded-full bg-wine-600 text-white transition group-hover:bg-wine-700">
        <ArrowUpRight size={18} {...ICON} className="transition-transform group-hover:rotate-45" />
      </span>
    </>
  );
  const cls = 'group relative inline-flex h-12 items-center rounded-full border border-line bg-white text-plum-900';
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button type={type} onClick={onClick} className={cls}>{inner}</button>;
};

export const Tabs = ({ items, value, onChange }) => (
  <div className="no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-wine-100 p-1" role="tablist">
    {items.map(([k, label]) => (
      <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
        className={`h-8 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-medium transition ${value === k ? 'bg-white text-wine-600 shadow-xs' : 'text-plum-600 hover:text-wine-600'}`}>
        {label}
      </button>
    ))}
  </div>
);

export const Chip = ({ on, children, onClick }) => (
  <button type="button" onClick={onClick} className={`chip ${on ? 'chip-on' : ''}`}>{children}</button>
);

export const SelectWrap = ({ children }) => (
  <div className="relative">
    {children}
    <ChevronDown size={16} {...ICON} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-plum-400" />
  </div>
);
