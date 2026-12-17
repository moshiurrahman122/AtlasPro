import type { IconSvgElement } from '@hugeicons/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BAND_H, BAND_W, BUDGET_Y, DEFAULT_MONTH, HATCH, MONTHS } from '../data/chart';
import { branch, DUE_THIS_MONTH, KPI, type Currency, type UpcomingItem } from '../data/mock';
import { ArrowDown01Icon, ArrowRight02Icon, ArrowUpRight01Icon, ContractsIcon, DropletIcon, FlashIcon, House01Icon, Store01Icon, Wallet01Icon } from '../icons';
import { useCountUp } from '../lib/hooks';
import { cx, daysUntil, money, moneyShort } from '../lib/format';
import { Button, Dropdown, Icon, Skeleton } from './ui';

/* ---------------- KPI tiles ---------------- */
function Trend({ tone, children }: { tone: 'green' | 'orange' | 'red'; children: ReactNode }) {
  return <span className={cx('trend', `trend--${tone}`)}>{children}</span>;
}

function Tile({ icon, title, value, of, trend, note, loading, onOpen }: {
  icon: IconSvgElement; title: string; value: number; of?: number; trend: ReactNode; note: string; loading: boolean; onOpen?: () => void;
}) {
  const v = useCountUp(value, 900, !loading);
  return (
    <article className="tile">
      <div className="tile__head">
        <span className="icon-circle"><Icon icon={icon} size={16} /></span>
        <h2 className="t-tile grow">{title}</h2>
        {onOpen && (
          <button className="tile__open" onClick={onOpen} aria-label={`Open ${title}`}><Icon icon={ArrowUpRight01Icon} size={16} /></button>
        )}
      </div>
      <div className="tile__body">
        {loading ? <Skeleton w={64} h={40} r={10} /> : <p className="t-kpi tabular">{Math.round(v)}{of !== undefined && <>/{of}</>}</p>}
        {loading ? <Skeleton w={150} h={18} r={6} /> : <p className="tile__note">{trend}<span className="t-small muted">{note}</span></p>}
      </div>
    </article>
  );
}

export function KpiTiles({ loading, overdueCount, oldestLate, keyDates, onNavigate }: {
  loading: boolean; overdueCount: number; oldestLate: number; keyDates: number; onNavigate: (p: string) => void;
}) {
  return (
    <section className="tiles" aria-label="Portfolio figures">
      <Tile icon={Store01Icon} title="Branches" value={KPI.branches} trend={<Trend tone="green">{KPI.toFinish} to finish</Trend>} note={`in ${KPI.cities} cities`} loading={loading} onOpen={() => onNavigate('Branches')} />
      <Tile icon={House01Icon} title="Acquisitions" value={KPI.acquisitionsOpened} of={KPI.acquisitionsGoal} trend={<Trend tone="green">{KPI.acquisitionsOpened} opened</Trend>} note="2026 goal" loading={loading} onOpen={() => onNavigate('Expansion')} />
      <Tile icon={ContractsIcon} title="Active leases" value={KPI.activeLeases} trend={<Trend tone="orange">{keyDates} dates</Trend>} note="in the next 90 days" loading={loading} onOpen={() => onNavigate('Leases')} />
      <Tile icon={Wallet01Icon} title="Overdue bills" value={overdueCount}
        trend={overdueCount > 0 ? <Trend tone="red">{oldestLate} {oldestLate === 1 ? 'day' : 'days'}</Trend> : <Trend tone="green">All paid</Trend>}
        note={overdueCount > 0 ? 'oldest bill late' : 'nothing late'} loading={loading} onOpen={() => onNavigate('Accounting')} />
    </section>
  );
}

/* ---------------- Monthly costs (band chart) ---------------- */
const TIP_W = 150, TIP_H = 79, GAP = 28;

export function MonthlyCosts({ currency, loading }: { currency: Currency; loading: boolean }) {
  const [active, setActive] = useState(DEFAULT_MONTH);
  const [width, setWidth] = useState(BAND_W);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);

  const done = MONTHS.filter((m) => !m.inProgress);
  const spent = done.reduce((a, m) => a + m.spent, 0);
  const budget = done.reduce((a, m) => a + m.budget, 0);
  const diff = budget - spent;
  const spentV = useCountUp(spent, 1100, !loading);
  const budgetV = useCountUp(budget, 1100, !loading);
  const diffV = useCountUp(Math.abs(diff), 1100, !loading);

  const k = width / BAND_W; // px per design unit
  const m = MONTHS[active];
  const cxPx = m.cx * k, cyPx = m.cy * k;
  const r = 3; // active dot radius (design 6px)
  // Tooltip goes below the dot (as in the design) when it fits, otherwise above, otherwise beside it.
  const H = BAND_H * k;
  const spaceBelow = H - cyPx - r - TIP_H, spaceAbove = cyPx - r - TIP_H;
  const place: 'below' | 'above' | 'side' = spaceBelow >= 8 ? 'below' : spaceAbove >= 8 ? 'above' : 'side';
  const gapV = Math.min(GAP, place === 'below' ? spaceBelow : spaceAbove);
  const below = place === 'below';
  const sideLeft = cxPx > width / 2;
  const tipLeft = place === 'side'
    ? Math.min(Math.max(sideLeft ? cxPx - 14 - TIP_W : cxPx + 14, 0), width - TIP_W)
    : Math.min(Math.max(cxPx - TIP_W / 2, 0), width - TIP_W);
  const tipTop = place === 'side' ? Math.min(Math.max(cyPx - TIP_H / 2, 0), Math.max(0, H - TIP_H))
    : below ? cyPx + r + gapV : cyPx - r - gapV - TIP_H;
  const over = m.spent > m.budget;

  const pick = (clientX: number) => {
    const rect = box.current!.getBoundingClientRect();
    const x = (clientX - rect.left) / k;
    let best = 0;
    MONTHS.forEach((mm, i) => { if (Math.abs(mm.cx - x) < Math.abs(MONTHS[best].cx - x)) best = i; });
    setActive(best);
  };

  return (
    <section className="card costs" aria-labelledby="costs-title">
      <div className="costs__head">
        <h2 id="costs-title" className="t-panel">Monthly costs</h2>
        <p className="t-body-l muted">Rent, utilities, other costs and VAT for all branches, 2026</p>
      </div>
      <div className="chart-box">
        <dl className="chart-stats">
          <div><dt className="t-small muted2">Spent so far</dt><dd className="t-value tabular">{loading ? <Skeleton w={90} h={24} /> : money(spentV, currency, false)}</dd></div>
          <div><dt className="t-small muted2">Budget to date</dt><dd className="t-value tabular">{loading ? <Skeleton w={90} h={24} /> : money(budgetV, currency, false)}</dd></div>
          <div><dt className="t-small muted2">{diff >= 0 ? 'Under budget' : 'Over budget'}</dt><dd className="t-value tabular">{loading ? <Skeleton w={70} h={24} /> : money(diffV, currency, false)}</dd></div>
        </dl>

        {loading ? <div className="band band--loading"><Skeleton h={150} r={12} /></div> : (
          <div className="band" ref={box} tabIndex={0} role="group"
            aria-label={`Monthly costs chart. ${m.long}: spent ${money(m.spent, currency, false)}, budget ${money(m.budget, currency, false)}. Use left and right arrow keys to change month.`}
            onMouseMove={(e) => pick(e.clientX)} onMouseLeave={() => setActive(DEFAULT_MONTH)}
            onTouchStart={(e) => pick(e.touches[0].clientX)} onTouchMove={(e) => pick(e.touches[0].clientX)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') { e.preventDefault(); setActive((a) => Math.min(MONTHS.length - 1, a + 1)); }
              if (e.key === 'ArrowLeft') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            }}>
            <svg viewBox={`0 0 ${BAND_W} ${BAND_H}`} width="100%" aria-hidden="true" className="band__svg">
              <line x1={0} x2={480} y1={BUDGET_Y} y2={BUDGET_Y} className="band__budget" />
              {HATCH.map(([x, y, h, tone], i) => (
                <line key={i} x1={x} y1={y} x2={x + 7} y2={y + h} className={cx('band__hatch', `tone-${tone}`)} style={{ animationDelay: `${i * 9}ms` }} />
              ))}
              {place === 'side'
                ? <line x1={sideLeft ? m.cx - 3 : m.cx + 3} x2={(sideLeft ? tipLeft + TIP_W : tipLeft) / k} y1={m.cy} y2={m.cy} className="band__connector" key={`c${active}`} />
                : <line x1={m.cx} x2={m.cx} y1={below ? m.cy + 3 : m.cy - 3} y2={(tipTop + (below ? 0 : TIP_H)) / k} className="band__connector" key={`c${active}`} />}
              {MONTHS.map((mm, i) => (
                <circle key={mm.label} cx={mm.cx} cy={mm.cy} r={i === active ? 3 : 1.75} className={cx('band__dot', mm.inProgress && 'is-progress', i === active && 'is-active')} style={{ animationDelay: `${600 + i * 50}ms` }} />
              ))}
            </svg>
            <span className="band__label t-caption" style={{ top: 36 * k }}>Budget {moneyShort(64000, currency)}</span>
            <div className="band__tip" style={{ left: tipLeft, top: tipTop }} aria-hidden="true">
              <p className="t-caption muted2">{m.long}{m.inProgress && ' · so far'}</p>
              <p className="band__tip-row"><span className="t-caption muted">Spent</span><span className={cx('t-tip', over && 'is-over')}>{money(m.spent, currency, false)}</span></p>
              <p className="band__tip-row"><span className="t-caption muted">Budget</span><span className="t-tip">{money(m.budget, currency, false)}</span></p>
            </div>
          </div>
        )}

        <div className="months" aria-hidden="true">
          {MONTHS.map((mm, i) => (
            <button key={mm.label} tabIndex={-1} className={cx('months__m', i === active && 'is-active', mm.inProgress && 'is-progress')} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}>{mm.label}</button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Left to pay ---------------- */
export function LeftToPay({ items, currency, setCurrency, loading, onOpenAccounting, onOverdue, onBill }: {
  items: UpcomingItem[]; currency: Currency; setCurrency: (c: Currency) => void; loading: boolean;
  onOpenAccounting: () => void; onOverdue: () => void; onBill: (id: string) => void;
}) {
  const left = items.filter((i) => i.state === 'open' && i.due.startsWith('2026-12') && i.amount != null && !(i.kind === 'lease_end' || i.kind === 'notice')).reduce((a, i) => a + (i.amount ?? 0), 0);
  const paidPct = Math.round(((DUE_THIS_MONTH - left) / DUE_THIS_MONTH) * 100);
  const v = useCountUp(left, 1000, !loading);
  const overdue = items.filter((i) => i.state === 'open' && daysUntil(i.due) < 0);
  const needAmount = overdue.filter((i) => i.needsAmount).length;
  const [bump, setBump] = useState(false);
  const prev = useRef(left);
  useEffect(() => { if (prev.current !== left) { setBump(true); prev.current = left; const t = setTimeout(() => setBump(false), 600); return () => clearTimeout(t); } }, [left]);

  return (
    <section className="card left-to-pay" aria-labelledby="ltp-title">
      <div className="ltp__top">
        <div className="row-between">
          <h2 id="ltp-title" className="t-panel">Left to pay this month</h2>
          <Dropdown label="Currency" align="right" width={180}
            items={(['GEL', 'USD', 'EUR'] as Currency[]).map((c) => ({ id: c, label: c, selected: c === currency }))}
            onSelect={(c) => setCurrency(c as Currency)}
            trigger={({ open, toggle, ref }) => (
              <button ref={ref} className={cx('currency', open && 'is-open')} onClick={toggle} aria-expanded={open} aria-haspopup="menu" aria-label={`Currency: ${currency}`}>
                {currency}<Icon icon={ArrowDown01Icon} size={14} className={cx('chev', open && 'is-open')} />
              </button>
            )} />
        </div>
        <div className="ltp__value">
          {loading ? <Skeleton w={190} h={45} r={10} /> : <p className={cx('t-kpi tabular', bump && 'is-bump')}>{money(v, currency)}</p>}
          {loading ? <Skeleton w={230} h={20} r={6} /> : (
            <p className="tile__note"><Trend tone="green">{paidPct}% paid</Trend><span className="t-body muted">of {money(DUE_THIS_MONTH, currency, false)} due this month</span></p>
          )}
        </div>
        <div className="ltp__actions">
          <Button variant="primary" className="btn--lg" leading={Wallet01Icon} onClick={onOpenAccounting}>Open accounting</Button>
          <Button variant="inset" className="btn--lg btn--arrow" trailing={ArrowRight02Icon} onClick={onOverdue}>Overdue bills</Button>
        </div>
      </div>

      <div className="overdue">
        <p className="overdue__head"><span className="t-body-lm">Overdue</span><span className="overdue__sep" aria-hidden="true" />
          <span className="t-body-l muted">{overdue.length === 0 ? 'Nothing overdue' : needAmount > 0 ? `${needAmount} ${needAmount === 1 ? 'bill needs' : 'bills need'} an amount` : `${overdue.length} ${overdue.length === 1 ? 'bill' : 'bills'} to pay`}</span></p>
        <div className="bills">
          {loading && [0, 1, 2].map((i) => <div key={i} className="bill"><Skeleton w={24} h={24} r={12} /><Skeleton w={80} h={14} /><Skeleton w={60} h={12} /></div>)}
          {!loading && overdue.length === 0 && <p className="bills__empty t-body muted">All bills are paid. Nice.</p>}
          {!loading && overdue.map((b) => (
            <button key={b.id} className="bill" onClick={() => onBill(b.id)} aria-label={`${b.kind === 'water' ? 'Water' : 'Electricity'} at ${branch(b.branch).label}: ${b.needsAmount ? 'amount to enter' : money(b.amount ?? 0, currency)}`}>
              <span className="bill__top">
                <span className={cx('kind-icon kind-icon--sm', `kind--${b.kind}`)}><Icon icon={b.kind === 'water' ? DropletIcon : FlashIcon} size={14} /></span>
                <span className="t-body-sb">{b.kind === 'water' ? 'Water' : 'Electricity'}</span>
              </span>
              <span className="bill__sp" />
              <span className={cx('t-body-sb tabular', b.needsAmount && 'bill__amount')}>{b.needsAmount ? 'Amount to enter' : money(b.amount ?? 0, currency)}</span>
              <span className="t-caption muted truncate">{shortBranch(b.branch)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The bill cards use short place names, as in the design. */
function shortBranch(id: string) {
  const map: Record<string, string> = { rose: 'Rose Revolution', chav: 'Batumi' };
  return map[id] ?? branch(id).label;
}
