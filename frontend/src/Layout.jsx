import { useState } from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { BarChart3, BookOpen, Bot, Flower2, Home, Landmark, LogOut, Menu, Package, PackagePlus, Plus, Receipt, ScrollText, Settings2, TrendingUp, Wallet, X } from 'lucide-react';
import { useAuth } from './auth';

const groups = (owner) => [
  { label: 'Utama', items: [['/', 'Beranda', Home]] },
  { label: 'Persediaan', items: [['/stok', 'Cek Stok', Package], ['/stok/kelola', 'Kelola Item', PackagePlus]] },
  { label: 'Keuangan', items: [['/keuangan/transaksi', 'Transaksi', Receipt], ['/keuangan/ringkasan', 'Ringkasan', BarChart3], ...(owner ? [['/keuangan/pengaturan', 'Modal & Kategori', Landmark]] : [])] },
  ...(owner ? [{ label: 'Wawasan', items: [['/analitik', 'Analitik', TrendingUp], ['/asisten', 'Asisten AI', Bot]] }] : []),
  { label: 'Lainnya', items: [['/bantuan', 'Bantuan', BookOpen]] },
];

const Logo = ({ light }) => (
  <Link to="/" className={`flex items-center gap-2 whitespace-nowrap font-display leading-none ${light ? 'text-[24px] text-wine-100' : 'text-[26px] text-wine-600'}`}>
    <Flower2 size={24} strokeWidth={1.75} className="shrink-0" /> Roemah Craft
  </Link>
);

export default function Layout() {
  const { user, logout } = useAuth();
  const [more, setMore] = useState(false);
  const [fab, setFab] = useState(false);
  const owner = user.role === 'owner';
  const g = groups(owner);
  const initial = user.name.slice(0, 1).toUpperCase();

  const side = ({ isActive }) => `flex h-11 items-center gap-3 rounded-full px-4 text-sm font-medium transition ${isActive ? 'bg-wine-100 text-wine-900 [&_svg]:text-wine-600' : 'text-wine-100 hover:bg-wine-100/10'}`;
  const bottom = ({ isActive }) => `relative flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] ${isActive ? 'text-wine-600' : 'text-plum-500'}`;

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col bg-wine-900 p-5 lg:flex">
        <Logo light />
        <nav className="scrollbar-sidebar -mr-2 mt-8 flex-1 space-y-5 overflow-y-auto pr-2">
          {g.map((grp) => (
            <div key={grp.label}>
              <p className="eyebrow mb-2 px-4 !text-wine-400">{grp.label}</p>
              <div className="space-y-1">
                {grp.items.map(([to, t, Icon]) => (
                  <NavLink key={to} to={to} end={to === '/' || to === '/stok'} className={side}><Icon size={20} strokeWidth={1.75} />{t}</NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-3 rounded-lg bg-wine-100/10 p-3 text-wine-100">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-wine-100 font-semibold text-wine-700">{initial}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{user.name}</p><p className="text-xs text-wine-300">{owner ? 'Pemilik' : 'Admin/Kasir'}</p></div>
          <button onClick={logout} aria-label="Keluar" className="rounded-full p-2 hover:bg-wine-100/10"><LogOut size={18} strokeWidth={1.75} /></button>
        </div>
      </aside>

      <div className="flex-1 lg:pl-[248px]">
        {/* Topbar */}
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-line-subtle bg-cream-100/95 px-4 backdrop-blur md:px-6 lg:justify-end lg:px-8">
          <div className="lg:hidden"><Logo /></div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-plum-600 sm:block">{user.name}</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-wine-100 font-semibold text-wine-700 ring-2 ring-wine-100">{initial}</span>
          </div>
        </header>
        <main className="px-4 pb-28 pt-6 md:px-6 lg:px-8 lg:pb-10"><Outlet /></main>
      </div>

      {/* Bottom nav mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid h-16 grid-cols-5 items-center border-t border-line-subtle bg-white lg:hidden">
        <NavLink to="/" end className={bottom}>{({ isActive }) => <><Bar on={isActive} /><Home size={22} strokeWidth={1.75} />Beranda</>}</NavLink>
        <NavLink to="/stok" className={bottom}>{({ isActive }) => <><Bar on={isActive} /><Package size={22} strokeWidth={1.75} />Stok</>}</NavLink>
        <div className="flex justify-center">
          <button onClick={() => setFab(true)} aria-label="Catat cepat" className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-wine-600 text-white shadow-md active:bg-wine-800"><Plus size={26} strokeWidth={1.75} /></button>
        </div>
        <NavLink to="/keuangan/transaksi" className={bottom}>{({ isActive }) => <><Bar on={isActive} /><Wallet size={22} strokeWidth={1.75} />Keuangan</>}</NavLink>
        <button onClick={() => setMore(true)} className={bottom({ isActive: false })}><Menu size={22} strokeWidth={1.75} />Lainnya</button>
      </nav>

      {(fab || more) && (
        <div className="fixed inset-0 z-50 flex items-end bg-plum-900/50 lg:hidden" onClick={() => { setFab(false); setMore(false); }}>
          <div className="max-h-[90vh] w-full space-y-1 overflow-y-auto rounded-t-xl bg-white p-6 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <h2>{fab ? 'Catat cepat' : 'Menu'}</h2>
              <button className="rounded-full p-2 hover:bg-wine-100" onClick={() => { setFab(false); setMore(false); }} aria-label="Tutup"><X size={20} strokeWidth={1.75} /></button>
            </div>
            {fab ? (
              <>
                <Link onClick={() => setFab(false)} to="/stok" className="flex h-12 items-center gap-3 rounded-md px-2 hover:bg-wine-100"><Package size={20} strokeWidth={1.75} className="text-wine-600" />Catat Stok (pilih item)</Link>
                <Link onClick={() => setFab(false)} to="/keuangan/transaksi" className="flex h-12 items-center gap-3 rounded-md px-2 hover:bg-wine-100"><Receipt size={20} strokeWidth={1.75} className="text-wine-600" />Catat Transaksi</Link>
              </>
            ) : (
              <>
                {g.flatMap((x) => x.items).filter(([to]) => !['/', '/stok', '/keuangan/transaksi'].includes(to)).map(([to, t, Icon]) => (
                  <Link key={to} onClick={() => setMore(false)} to={to} className="flex h-12 items-center gap-3 rounded-md px-2 hover:bg-wine-100"><Icon size={20} strokeWidth={1.75} className="text-wine-600" />{t}</Link>
                ))}
                <button onClick={logout} className="flex h-12 w-full items-center gap-3 rounded-md px-2 text-bad-fg hover:bg-bad-bg"><LogOut size={20} strokeWidth={1.75} />Keluar</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const Bar = ({ on }) => on ? <span className="absolute top-0 h-1 w-8 rounded-full bg-wine-600" /> : null;
