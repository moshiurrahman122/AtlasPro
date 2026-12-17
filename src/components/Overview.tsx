import { ArrowUpRight01Icon, BalanceScaleIcon, ChartIncreaseIcon, Csv01Icon, Download04Icon, Pdf01Icon, Store01Icon, Xls01Icon } from '../icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PORTFOLIO, RATES, SYMBOL, type Currency } from '../data/mock';
import { cx } from '../lib/format';
import { useCountUp } from '../lib/hooks';
import { useToast } from './Toast';
import { Button, Dropdown, Icon, IconButton, Pill, Skeleton } from './ui';

export function PageHeader({ currency, setCurrency }: { currency: Currency; setCurrency: (c: Currency) => void }) {
  const toast = useToast();
  const [exporting, setExporting] = useState<string | null>(null);
  const doExport = (fmt: string) => {
    setExporting(fmt);
    setTimeout(() => { setExporting(null); toast.show(`Portfolio report exported as ${fmt}.`, { tone: 'success' }); }, 1400);
  };
  return (
    <div className="page-header">
      <div>
        <h1 className="t-page-title">Portfolio overview</h1>
        <p className="t-body-l muted">10 branches · Amounts in {currency} · As of 14 Dec 2026</p>
      </div>
      <div className="page-header__actions">
        <Dropdown label="Report currency" align="right" width={220}
          items={(Object.keys(RATES) as Currency[]).map((c) => ({ id: c, label: `${c} (${SYMBOL[c]})`, selected: c === currency }))}
          onSelect={(c) => { setCurrency(c as Currency); toast.show(`Amounts now shown in ${c}.`); }}
          footer={<p className="menu__foot t-caption muted">Demo exchange rates</p>}
          trigger={(p) => <Button ref={p.ref} aria-expanded={p['aria-expanded']} aria-haspopup="menu" onClick={p.toggle} trailing="chevron" className={cx(p.open && 'is-open')}>Report in: {currency}</Button>} />
        <Dropdown label="Export format" align="right" width={220}
          items={[{ id: 'PDF', label: 'PDF report', icon: Pdf01Icon }, { id: 'CSV', label: 'CSV', icon: Csv01Icon }, { id: 'Excel', label: 'Excel', icon: Xls01Icon }]}
          onSelect={doExport}
          trigger={(p) => <Button ref={p.ref} aria-expanded={p['aria-expanded']} aria-haspopup="menu" onClick={p.toggle} leading={Download04Icon} loading={!!exporting} className={cx(p.open && 'is-open')}>{exporting ? 'Exporting…' : 'Export'}</Button>} />
      </div>
    </div>
  );
}

function KpiCard({ title, icon, value, meta, loading, href = '#' }: { title: string; icon: IconSvgElement; value: ReactNode; meta: ReactNode; loading: boolean; href?: string }) {
  if (loading) return (
    <div className="card kpi" aria-busy="true">
      <div className="kpi__head"><Skeleton w={40} h={40} r={999} /><Skeleton w="45%" h={16} /></div>
      <div className="kpi__body"><div className="kpi__numbers"><Skeleton w={120} h={40} r={10} /><Skeleton w={150} h={20} /></div></div>
    </div>
  );
  return (
    <article className="card kpi">
      <div className="kpi__head">
        <span className="icon-circle"><Icon icon={icon} size={20} /></span>
        <h2 className="t-tile kpi__title">{title}</h2>
        <IconButton icon={ArrowUpRight01Icon} label={`Open ${title}`} size={32} iconSize={16} className="kpi__open" onClick={() => (location.hash = href)} tooltip={false} />
      </div>
      <div className="kpi__body">
        <div className="kpi__numbers">
          <div className="kpi__value">{value}</div>
          <div className="kpi__meta">{meta}</div>
        </div>
      </div>
    </article>
  );
}

function Count({ to, decimals = 0, prefix = '' }: { to: number; decimals?: number; prefix?: string }) {
  const v = useCountUp(to, 1000);
  return <span className="tabular">{prefix}{v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</span>;
}

export function KpiRow({ loading, currency, leftToPay, openPayments }: { loading: boolean; currency: Currency; leftToPay: number; openPayments: number }) {
  const rate = RATES[currency];
  const track = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  // Mobile: the three cards become a swipe slider (native scroll-snap) with dots.
  useEffect(() => {
    const el = track.current; if (!el) return;
    const onScroll = () => {
      const cards = Array.from(el.children) as HTMLElement[];
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0, dist = Infinity;
      cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft - el.offsetLeft + c.offsetWidth / 2 - mid); if (d < dist) { dist = d; best = i; } });
      setSlide(best);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);
  const goTo = (i: number) => { const el = track.current; const c = el?.children[i] as HTMLElement | undefined; if (el && c) el.scrollTo({ left: c.offsetLeft - el.offsetLeft, behavior: 'smooth' }); };
  const titles = ['Branches', 'Due in December', 'Acquisitions 2026'];
  return (
    <section className="kpi-slider" aria-label="Key figures" aria-roledescription="carousel"
      onKeyDown={(e) => { if (e.key === 'ArrowRight') goTo(Math.min(2, slide + 1)); if (e.key === 'ArrowLeft') goTo(Math.max(0, slide - 1)); }}>
    <div className="kpi-row" ref={track}>
      <KpiCard loading={loading} title="Branches" icon={Store01Icon} href="branches"
        value={<span className="t-kpi"><Count to={PORTFOLIO.branches} /></span>}
        meta={<><Pill tone="green">{PORTFOLIO.leased} leased</Pill><span className="t-small muted">{PORTFOLIO.owned} owned</span></>} />
      <KpiCard loading={loading} title="Due in December" icon={BalanceScaleIcon} href="payments"
        value={<span className="t-kpi"><Count to={leftToPay * rate} decimals={2} prefix={SYMBOL[currency]} /></span>}
        meta={<><Pill tone="blue">{openPayments} {openPayments === 1 ? 'payment' : 'payments'}</Pill><span className="t-small muted">due this month</span></>} />
      <KpiCard loading={loading} title="Acquisitions 2026" icon={ChartIncreaseIcon} href="expansion"
        value={<span className="t-kpi"><Count to={PORTFOLIO.acquisitionsDone} /><span className="t-value muted"> of {PORTFOLIO.acquisitionsGoal}</span></span>}
        meta={<><Pill tone="orange">{PORTFOLIO.acquisitionsGoal - PORTFOLIO.acquisitionsDone} to go</Pill><span className="t-small muted">{PORTFOLIO.goals} goals</span></>} />
    </div>
    <div className="kpi-dots" role="tablist" aria-label="Choose a figure">
      {titles.map((t, i) => <button key={t} role="tab" aria-selected={slide === i} aria-label={t} className={cx('kpi-dot', slide === i && 'is-active')} onClick={() => goTo(i)} />)}
    </div>
    </section>
  );
}
