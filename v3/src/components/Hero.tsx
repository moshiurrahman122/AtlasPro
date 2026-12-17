import type { IconSvgElement } from '@hugeicons/react';
import { useRef, useState, type ReactNode } from 'react';
import { KPI, RATES, SYMBOL, THIS_WEEK, WEEKS, type Currency } from '../data/mock';
import { Alert02Icon, ArrowUpRight01Icon, Calendar03Icon, Store01Icon, StoreAdd01Icon, Wallet01Icon } from '../icons';
import { cx, formatDate } from '../lib/format';
import { useCountUp, useDragScroll } from '../lib/hooks';
import { Dropdown, Icon, IconButton, Skeleton } from './ui';

/* ---------------- KPI cards ---------------- */
interface KpiProps {
  title: string; tone: 'blue' | 'violet' | 'teal' | 'rose'; icon: IconSvgElement; value: ReactNode; foot: ReactNode;
  openLabel: string; onOpen: () => void; loading: boolean;
}
function Kpi({ title, tone, icon, value, foot, openLabel, onOpen, loading }: KpiProps) {
  return (
    <article className="kpi card">
      <div className="kpi__top">
        <div className="kpi__content">
          <h2 className="t-kpi-title">{title}</h2>
          {loading ? <Skeleton w={120} h={40} r={10} /> : <p className="kpi__value">{value}</p>}
        </div>
        <span className={cx('kpi__tile', `tile--${tone}`)}><Icon icon={icon} size={18} /></span>
      </div>
      <div className="kpi__foot">
        {loading ? <Skeleton w={170} h={14} /> : <p className="t-body muted truncate">{foot}</p>}
        <IconButton icon={ArrowUpRight01Icon} label={openLabel} size={30} iconSize={16} variant="inset" className="open-btn" onClick={onOpen} tooltip="top" />
      </div>
    </article>
  );
}

function Money({ gel, currency, animate }: { gel: number; currency: Currency; animate: boolean }) {
  const v = useCountUp(gel * RATES[currency], 900, animate);
  return <><span className="kpi__unit">{SYMBOL[currency]}</span>{v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</>;
}
function Count({ n, animate }: { n: number; animate: boolean }) {
  return <>{Math.round(useCountUp(n, 700, animate))}</>;
}

export function KpiGrid({ loading, currency, leftToPay, decPayments, overdue, toEnter, oldestLate, onNavigate, onOverdue }: {
  loading: boolean; currency: Currency; leftToPay: number; decPayments: number; overdue: number; toEnter: number; oldestLate: number;
  onNavigate: (page: string) => void; onOverdue: () => void;
}) {
  const go = !loading;
  const row = useRef<HTMLDivElement>(null);
  useDragScroll(row);
  return (
    <div className="kpis" ref={row}>
      <Kpi title="Branches" tone="blue" icon={Store01Icon} loading={loading} value={<Count n={KPI.branches} animate={go} />}
        foot={`${KPI.leased} leased · ${KPI.owned} owned`} openLabel="Open branches" onOpen={() => onNavigate('Branches')} />
      <Kpi title="Left to pay in December" tone="violet" icon={Wallet01Icon} loading={loading} value={<Money gel={leftToPay} currency={currency} animate={go} />}
        foot={`${decPayments} payments · ${overdue} overdue · ${toEnter} to enter`} openLabel="Open accounting" onOpen={() => onNavigate('Accounting')} />
      <Kpi title="Acquisitions 2026" tone="teal" icon={StoreAdd01Icon} loading={loading}
        value={<><Count n={KPI.acquisitionsOpened} animate={go} /><span className="kpi__of">of {KPI.acquisitionsGoal}</span></>}
        foot={`${KPI.acquisitionsGoal - KPI.acquisitionsOpened} to go · ${KPI.goals} goals`} openLabel="Open expansion" onOpen={() => onNavigate('Expansion')} />
      <Kpi title="Overdue" tone="rose" icon={Alert02Icon} loading={loading} value={<Count n={overdue} animate={go} />}
        foot={overdue ? `Oldest is ${oldestLate} ${oldestLate === 1 ? 'day' : 'days'} late` : 'Nothing is late'} openLabel="Show overdue items" onOpen={onOverdue} />
    </div>
  );
}

/* ---------------- Upcoming by week ---------------- */
const MAX = 20000;
const TICKS = [20000, 15000, 10000, 5000, 0];
const k = (gel: number, c: Currency) => SYMBOL[c] + (gel * RATES[c] / 1000).toFixed(1) + 'K';

export function WeekChart({ currency, loading }: { currency: Currency; loading: boolean }) {
  const [range, setRange] = useState<4 | 8>(8);
  const weeks = WEEKS.slice(0, range);
  const [hover, setHover] = useState<string | null>(null);
  const shown = hover ?? THIS_WEEK;
  const max = MAX * RATES[currency];
  const tick = (t: number) => SYMBOL[currency] + Math.round((t * RATES[currency]) / 1000) + (t ? 'K' : '');

  return (
    <section className="card chart-card" aria-labelledby="week-title">
      <div className="chart-card__head">
        <div className="stack">
          <h2 id="week-title" className="t-card-title">Upcoming by week</h2>
          <p className="t-body muted">Rent and utilities due each week</p>
        </div>
        <Dropdown label="Range" align="right" width={180}
          items={[{ id: '4', label: '1 month', selected: range === 4 }, { id: '8', label: '2 months', selected: range === 8 }]}
          onSelect={(id) => setRange(Number(id) as 4 | 8)}
          trigger={({ open, toggle, ref }) => (
            <button ref={ref} className={cx('soft-pill', open && 'is-open')} onClick={toggle} aria-expanded={open} aria-haspopup="menu">
              {range === 8 ? '2 months' : '1 month'}<Icon icon={Calendar03Icon} size={16} />
            </button>
          )} />
      </div>
      <div className="legend" aria-hidden="true">
        <span className="legend__item"><span className="swatch swatch--rent" />Rent</span>
        <span className="legend__item"><span className="swatch swatch--util" />Utilities</span>
      </div>

      <div className="chart" role="list" aria-label="Rent and utilities due per week">
        {TICKS.map((t, i) => (
          <div key={t} className="chart__grid" style={{ top: 7 + i * 62.25 }}><span className="chart__tick mono">{tick(t)}</span></div>
        ))}
        <div className="chart__cols" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
          {weeks.map((w, i) => {
            const now = w.start === THIS_WEEK;
            const rh = (w.rent * RATES[currency] / max) * 249;
            const uh = (w.utilities * RATES[currency] / max) * 249;
            const label = formatDate(w.start);
            const on = shown === w.start;
            return (
              <div key={w.start} role="listitem" className={cx('col', now && 'is-now', on && 'is-on')}
                tabIndex={0} aria-label={`${now ? 'This week, ' : 'Week of '}${label}: rent ${k(w.rent, currency)}, utilities ${k(w.utilities, currency)}`}
                onMouseEnter={() => setHover(w.start)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(w.start)} onBlur={() => setHover(null)}>
                <div className="col__bars">
                  {loading ? <Skeleton w="100%" h={60 + ((i * 37) % 110)} r={10} /> : <>
                    <span className="bar bar--util" style={{ height: uh, animationDelay: `${i * 50 + 200}ms` }} />
                    <span className="bar bar--rent" style={{ height: rh, animationDelay: `${i * 50}ms` }} />
                  </>}
                  {on && !loading && (
                    <span className="chart-tip" role="tooltip" style={{ bottom: Math.max(rh + uh - 40, 8) }}>
                      <span className="chart-tip__title">{now ? 'This week · ' : 'Week of '}{label}</span>
                      <span>Rent {k(w.rent, currency)}</span>
                      <span>Utilities {k(w.utilities, currency)}</span>
                    </span>
                  )}
                </div>
                <span className="col__label">{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
