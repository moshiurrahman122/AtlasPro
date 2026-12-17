import { useCallback, useEffect, useMemo, useState } from 'react';
import { isLease, UPCOMING, type Currency, type UpcomingItem } from './data/mock';
import { useHotkey, useSimulatedQuery } from './lib/hooks';
import { cx } from './lib/format';
import { TopBar, Sidebar } from './components/Shell';
import { KpiRow, PageHeader } from './components/Overview';
import { Upcoming } from './components/Upcoming';
import { BranchesToFinish, KeyLeaseDates, Team } from './components/SideCards';
import { AiPanel, CommandPalette } from './components/Overlays';
import { ToastProvider, useToast } from './components/Toast';

type Preview = 'live' | 'loading' | 'empty' | 'error';

function Home() {
  const toast = useToast();
  const [items, setItems] = useState<UpcomingItem[]>(UPCOMING);
  const [currency, setCurrency] = useState<Currency>('GEL');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [active, setActive] = useState('home');
  const [branch, setBranch] = useState('All');
  const [readings, setReadings] = useState(119);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [ai, setAi] = useState<{ open: boolean; q?: string }>({ open: false });
  // Review other states with ?state=loading|empty|error or #loading / #empty / #error (no on-screen controls).
  const [preview, setPreview] = useState<Preview>(() => { const q = new URLSearchParams(location.search).get('state') ?? location.hash.slice(1); return q === 'loading' || q === 'empty' || q === 'error' ? q : 'live'; });
  const [reload, setReload] = useState(0);

  // Initial load (and replays). Error preview fails the request.
  const query = useSimulatedQuery(`${reload}-${preview}`, preview === 'loading' ? 1e9 : 1100, preview === 'error');
  const loading = query === 'loading';

  const decOpen = items.filter((i) => !isLease(i.kind) && i.due.startsWith('2026-12'));
  const leftToPay = decOpen.filter((i) => i.state === 'open').reduce((s, i) => s + (i.amount ?? 0), 0);
  const openPayments = decOpen.filter((i) => i.state === 'open').length;

  const setState = useCallback((id: string, state: UpcomingItem['state']) => setItems((all) => all.map((i) => (i.id === id ? { ...i, state } : i))), []);
  const openPalette = useCallback(() => setPaletteOpen(true), []);
  const openAi = useCallback((q?: string) => setAi({ open: true, q }), []);
  useHotkey('k', openPalette);
  useEffect(() => { if (!mobileNav) return; const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMobileNav(false); document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc); }, [mobileNav]);
  useHotkey('j', useCallback(() => openAi(), [openAi]));

  const navigate = useCallback((id: string) => {
    setActive(id);
    if (id !== 'home') toast.show(`${id[0].toUpperCase() + id.slice(1)} isn’t part of this prototype — showing Home.`);
  }, [toast]);
  const pickBranch = useCallback((b: string) => {
    setBranch(b);
    document.getElementById('upcoming-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast.show(<>Showing upcoming items for <b>{b}</b>.</>);
  }, [toast]);

  const status = useMemo(() => (preview === 'empty' ? 'success' : query), [preview, query]);

  return (
    <div className={cx('app', collapsed && 'is-collapsed')}>
      <a href="#main" className="skip-link">Skip to content</a>
      <TopBar readings={readings} onOpenPalette={openPalette} onOpenAi={() => openAi()} onOpenMenu={() => setMobileNav(true)} />
      <div className="body">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} active={active} onNavigate={(id) => { setMobileNav(false); navigate(id); }} onAsk={(q) => { setMobileNav(false); openAi(q); }} mobileOpen={mobileNav} onCloseMobile={() => setMobileNav(false)} />
        <main id="main" className="main">
          <PageHeader currency={currency} setCurrency={setCurrency} />
          <div className="content">
            <div className="col-left">
              <KpiRow loading={loading} currency={currency} leftToPay={preview === 'empty' ? 0 : leftToPay} openPayments={preview === 'empty' ? 0 : openPayments} />
              <Upcoming items={items} currency={currency} status={status} onRetry={() => { setPreview('live'); setReload((r) => r + 1); }} forceEmpty={preview === 'empty'}
                branch={branch} setBranch={setBranch}
                onPay={(id) => setState(id, 'paid')} onUndoPay={(id) => { setState(id, 'open'); toast.show('Payment undone.'); }} onReview={(id) => setState(id, 'reviewed')} />
            </div>
            <aside className="col-right" aria-label="Portfolio status">
              <KeyLeaseDates loading={loading} onOpen={pickBranch} />
              <BranchesToFinish loading={loading} />
              <Team loading={loading} />
            </aside>
          </div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={items} onPickBranch={pickBranch} onNavigate={navigate} />
      <AiPanel open={ai.open} initialQuestion={ai.q} onClose={() => setAi({ open: false })} readings={readings} setReadings={setReadings} items={items} currency={currency} />

    </div>
  );
}

export default function App() {
  return <ToastProvider><Home /></ToastProvider>;
}
