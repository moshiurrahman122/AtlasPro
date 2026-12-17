import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { branch, BRANCHES, isLease, KIND_LABEL, PEOPLE, person, type Currency, type Kind, type UpcomingItem } from '../data/mock';
import { Alert02Icon, ArrowLeft01Icon, ArrowRight01Icon, FilterHorizontalIcon, InboxIcon, RefreshIcon, Search01Icon, SearchRemoveIcon } from '../icons';
import { cx, daysUntil, formatDate, money } from '../lib/format';
import { Button, Dropdown, Icon, IconButton, Modal, Skeleton } from './ui';
import { useToast } from './Toast';

type Tab = 'all' | 'overdue' | 'payments' | 'lease';
type TypeFilter = 'any' | 'electricity' | 'water' | 'rent';
type WhenFilter = 'any' | 'week' | 'month' | 'later';
// 4 rows when the table sits beside the right-hand column (1200px and up, as in Figma at 1600),
// so the card bottoms line up. Narrower, the table spans the full width with nothing beside it, so show 6.
const WIDE = "(min-width: 1200px)";
function useRowsPerPage() {
  const get = () => (typeof window === "undefined" || window.matchMedia(WIDE).matches ? 4 : 6);
  const [n, setN] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const on = () => setN(get());
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return n;
}

export function statusOf(due: string): { tone: 'danger' | 'warning' | 'neutral'; label: string } {
  const d = daysUntil(due);
  if (d < 0) return { tone: 'danger', label: `Overdue · ${-d} ${-d === 1 ? 'day' : 'days'}` };
  if (d === 0) return { tone: 'warning', label: 'Today' };
  if (d === 1) return { tone: 'warning', label: 'Tomorrow' };
  return { tone: d <= 7 ? 'warning' : 'neutral', label: `In ${d} days` };
}
export function StatusPill({ due }: { due: string }) {
  const s = statusOf(due);
  return <span className={cx('status', `status--${s.tone}`)}><span className="status__dot" aria-hidden="true" />{s.label}</span>;
}
export const KindBar = ({ kind }: { kind: Kind }) => <span className={cx('kind-bar', `kind--${kind}`)} aria-hidden="true" />;

interface Props {
  items: UpcomingItem[]; setItems: (fn: (prev: UpcomingItem[]) => UpcomingItem[]) => void; currency: Currency;
  status: 'loading' | 'success' | 'error'; onRetry: () => void; tab: Tab; setTab: (t: Tab) => void;
  branchFilter: string; setBranchFilter: (b: string) => void; openBill: string | null; clearOpenBill: () => void; forceEmpty?: boolean;
  onAccounting: () => void;
}

export const Upcoming = forwardRef<HTMLElement, Props>(function Upcoming({ items, setItems, currency, status, onRetry, tab, setTab, branchFilter, setBranchFilter, openBill, clearOpenBill, forceEmpty, onAccounting }, ref) {
  const PAGE = useRowsPerPage();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [owner, setOwner] = useState('all');
  const [type, setType] = useState<TypeFilter>('any');
  const [when, setWhen] = useState<WhenFilter>('any');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<{ kind: 'pay' | 'review'; id: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const open = useMemo(() => (forceEmpty ? [] : items.filter((i) => i.state === 'open')), [items, forceEmpty]);
  const counts = {
    all: open.length,
    overdue: open.filter((i) => daysUntil(i.due) < 0).length,
    payments: open.filter((i) => !isLease(i.kind)).length,
    lease: open.filter((i) => isLease(i.kind)).length,
  };

  const filtered = useMemo(() => open.filter((i) => {
    if (tab === 'overdue' && daysUntil(i.due) >= 0) return false;
    if (tab === 'payments' && isLease(i.kind)) return false;
    if (tab === 'lease' && !isLease(i.kind)) return false;
    if (owner !== 'all' && i.owner !== owner) return false;
    if (branchFilter !== 'all' && i.branch !== branchFilter) return false;
    if (type !== 'any' && i.kind !== type) return false;
    const d = daysUntil(i.due);
    if (when === 'week' && d > 7) return false;
    if (when === 'month' && d > 31) return false;
    if (when === 'later' && d <= 31) return false;
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      const hay = `${KIND_LABEL[i.kind]} ${branch(i.branch).label} ${branch(i.branch).city} ${person(i.owner).name} ${formatDate(i.due)}`.toLowerCase();
      if (!hay.includes(s)) return false;
    }
    return true;
  }), [open, tab, owner, branchFilter, type, when, q]);

  useEffect(() => { setPage(1); }, [tab, owner, branchFilter, type, when, q]);
  useEffect(() => {
    if (!openBill) return;
    const it = items.find((i) => i.id === openBill);
    if (it && it.state === 'open') setModal({ kind: isLease(it.kind) ? 'review' : 'pay', id: it.id });
    clearOpenBill();
  }, [openBill, items, clearOpenBill]);

  const last = Math.max(1, Math.ceil(filtered.length / PAGE));
  const cur = Math.min(page, last);
  const rows = filtered.slice((cur - 1) * PAGE, cur * PAGE);
  const from = filtered.length ? (cur - 1) * PAGE + 1 : 0;
  const to = Math.min(cur * PAGE, filtered.length);
  const extra = (type !== 'any' ? 1 : 0) + (when !== 'any' ? 1 : 0);
  const anyFilter = q || owner !== 'all' || branchFilter !== 'all' || extra > 0;
  const clearAll = () => { setQ(''); setOwner('all'); setBranchFilter('all'); setType('any'); setWhen('any'); };
  const update = (id: string, patch: Partial<UpcomingItem>) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const current = modal ? items.find((i) => i.id === modal.id) : undefined;
  const ok = status === 'success';

  return (
    <section className="card upcoming" aria-labelledby="upcoming-title" ref={ref} id="upcoming">
      <div className="upcoming__head">
        <div className="stack">
          <h2 id="upcoming-title" className="t-card-title">Upcoming</h2>
          <p className="t-body muted">{ok ? `${counts.all} items over the next 2 months` : 'Payments and lease decisions'}</p>
        </div>
        <div className="seg" role="tablist" aria-label="Show">
          {([['all', 'All'], ['overdue', 'Overdue'], ['payments', 'Payments'], ['lease', 'Leases']] as [Tab, string][]).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={cx('seg__tab', tab === id && 'is-active', id === 'overdue' && 'is-alert')} onClick={() => setTab(id)}>
              {label}<span className="seg__n mono">{ok ? counts[id] : '–'}</span>
            </button>
          ))}
        </div>
        <button className="link" onClick={onAccounting}>Open accounting</button>
      </div>

      <div className="toolbar">
        <label className="search">
          <Icon icon={Search01Icon} size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter this list" aria-label="Filter upcoming items" />
        </label>
        <Dropdown label="Responsible" width={220}
          items={[{ id: 'all', label: 'Anyone', selected: owner === 'all' }, ...PEOPLE.map((p) => ({ id: p.id, label: p.name, selected: owner === p.id }))]}
          onSelect={setOwner}
          trigger={({ open: o, toggle, ref: r }) => (
            <Button ref={r} variant="select" className={cx(o && 'is-open', owner !== 'all' && 'is-filtered')} title={`Responsible: ${owner === 'all' ? 'Anyone' : person(owner).name}`} trailing="chevron" onClick={toggle} aria-expanded={o} aria-haspopup="menu">
              <span className="muted">Responsible:</span> {owner === 'all' ? 'Anyone' : person(owner).name}
            </Button>
          )} />
        <Dropdown label="Branch" width={280}
          items={[{ id: 'all', label: 'All', selected: branchFilter === 'all' }, ...BRANCHES.map((b) => ({ id: b.id, label: b.label, hint: b.city, selected: branchFilter === b.id }))]}
          onSelect={setBranchFilter}
          trigger={({ open: o, toggle, ref: r }) => (
            <Button ref={r} variant="select" className={cx(o && 'is-open', branchFilter !== 'all' && 'is-filtered')} title={`Branch: ${branchFilter === 'all' ? 'All' : branch(branchFilter).label}`} trailing="chevron" onClick={toggle} aria-expanded={o} aria-haspopup="menu">
              <span className="muted">Branch:</span> <span className="truncate">{branchFilter === 'all' ? 'All' : branch(branchFilter).label}</span>
            </Button>
          )} />
        <Dropdown label="More filters" align="right" width={260}
          trigger={({ open: o, toggle, ref: r }) => (
            <span className="filter-btn">
              <IconButton ref={r} icon={FilterHorizontalIcon} label="More filters" size={40} iconSize={18} variant="inset" className={cx(o && 'is-open', extra > 0 && 'is-filtered')} onClick={toggle} aria-expanded={o} aria-haspopup="menu" />
              {extra > 0 && <span className="filter-count mono">{extra}</span>}
            </span>
          )}>
          <p className="menu__header t-label muted">Type</p>
          {([['any', 'All types'], ['electricity', 'Electricity'], ['water', 'Water'], ['rent', 'Rent']] as [TypeFilter, string][]).map(([id, label]) => (
            <button key={id} role="menuitemradio" aria-checked={type === id} tabIndex={-1} className={cx('menu__item', type === id && 'is-selected')} onClick={() => setType(id)}>
              <span className="menu__radio" aria-hidden="true" /><span className="menu__label">{label}</span>
            </button>
          ))}
          <p className="menu__header t-label muted">Due</p>
          {([['any', 'Any time'], ['week', 'Within 7 days'], ['month', 'Within a month'], ['later', 'Later']] as [WhenFilter, string][]).map(([id, label]) => (
            <button key={id} role="menuitemradio" aria-checked={when === id} tabIndex={-1} className={cx('menu__item', when === id && 'is-selected')} onClick={() => setWhen(id)}>
              <span className="menu__radio" aria-hidden="true" /><span className="menu__label">{label}</span>
            </button>
          ))}
          {extra > 0 && <div className="menu__foot"><button className="link" onClick={() => { setType('any'); setWhen('any'); }}>Clear filters</button></div>}
        </Dropdown>
      </div>

      <div className="table" role="table" aria-label="Upcoming payments and lease decisions" ref={top}>
        <div className="tr tr--head" role="row">
          <span className="td td--item" role="columnheader">Item and branch</span>
          <span className="td td--owner" role="columnheader">Responsible</span>
          <span className="td td--due" role="columnheader">Due</span>
          <span className="td td--amount" role="columnheader">Amount</span>
          <span className="td td--status" role="columnheader">Status</span>
          <span className="td td--action" role="columnheader"><span className="sr-only">Action</span></span>
        </div>

        {status === 'loading' && Array.from({ length: PAGE }, (_, i) => (
          <div key={i} className="tr tr--row" role="row">
            <span className="td td--item"><Skeleton w={4} h={36} r={2} /><span className="stack"><Skeleton w={90} h={15} /><Skeleton w={170} h={13} /></span></span>
            <span className="td td--owner"><Skeleton w={34} h={34} r={17} /><Skeleton w={70} h={14} /></span>
            <span className="td td--due"><Skeleton w={48} h={14} /></span>
            <span className="td td--amount"><Skeleton w={80} h={14} /></span>
            <span className="td td--status"><Skeleton w={110} h={26} r={13} /></span>
            <span className="td td--action"><Skeleton w={72} h={38} r={19} /></span>
          </div>
        ))}

        {status === 'error' && (
          <div className="table__state" role="row"><span role="cell" className="state">
            <span className="state__icon state__icon--red"><Icon icon={Alert02Icon} size={22} /></span>
            <span className="t-row-title">Couldn’t load upcoming items</span>
            <span className="t-body muted">Check your connection and try again.</span>
            <Button variant="dark" size="sm" leading={RefreshIcon} onClick={onRetry}>Try again</Button>
          </span></div>
        )}

        {ok && rows.length === 0 && (
          <div className="table__state" role="row"><span role="cell" className="state">
            <span className="state__icon"><Icon icon={anyFilter ? SearchRemoveIcon : InboxIcon} size={22} /></span>
            <span className="t-row-title">{anyFilter ? 'Nothing matches these filters' : tab === 'overdue' ? 'Nothing is overdue' : 'You’re all caught up'}</span>
            <span className="t-body muted">{anyFilter ? 'Try another search or clear the filters.' : 'New payments and lease decisions will show up here.'}</span>
            {anyFilter && <Button variant="inset" size="sm" onClick={clearAll}>Clear filters</Button>}
          </span></div>
        )}

        {ok && rows.map((i, n) => {
          const p = person(i.owner);
          const b = branch(i.branch);
          const action = isLease(i.kind) ? 'Review' : 'Pay';
          return (
            <div key={i.id} className="tr tr--row" role="row" style={{ animationDelay: `${n * 40}ms` }}>
              <span className="td td--item" role="cell"><KindBar kind={i.kind} /><span className="stack"><span className="t-item truncate">{KIND_LABEL[i.kind]}</span><span className="t-body muted truncate">{b.label} · {b.city}</span></span></span>
              <span className="td td--owner" role="cell"><span className="initials" style={{ background: p.tone }}>{p.initials}</span><span className="t-cell truncate">{p.name}</span></span>
              <span className="td td--due mono-cell" role="cell">{formatDate(i.due)}</span>
              <span className="td td--amount mono-cell strong" role="cell">
                {isLease(i.kind) ? '—' : money(i.amount ?? 0, currency)}
              </span>
              <span className="td td--status" role="cell"><StatusPill due={i.due} /></span>
              <span className="td td--action" role="cell">
                <Button variant="row" onClick={() => setModal({ kind: isLease(i.kind) ? 'review' : 'pay', id: i.id })} aria-label={`${action}: ${KIND_LABEL[i.kind]}, ${b.label}`}>{action}</Button>
              </span>
            </div>
          );
        })}
      </div>

      <div className="upcoming__foot">
        <p className="t-body muted grow" aria-live="polite">{ok ? (filtered.length ? `Showing ${from}–${to} of ${filtered.length}` : 'Showing 0 items') : status === 'loading' ? 'Loading…' : ' '}</p>
        {ok && filtered.length > 0 && <>
          <span className="t-body-m body nowrap">Page {cur} of {last}</span>
          <IconButton icon={ArrowLeft01Icon} label="Previous page" size={36} iconSize={18} variant="inset" disabled={cur <= 1} onClick={() => setPage(cur - 1)} tooltip="top" />
          <IconButton icon={ArrowRight01Icon} label="Next page" size={36} iconSize={18} variant="inset" disabled={cur >= last} onClick={() => setPage(cur + 1)} tooltip="top" />
        </>}
      </div>

      {current && modal?.kind === 'pay' && (
        <PayModal item={current} currency={currency} onClose={() => setModal(null)} onPaid={(gel) => {
          const before = current;
          update(current.id, { state: 'paid', amount: gel, needsAmount: false });
          setModal(null);
          toast.show(<>Paid {money(gel, currency)} · {branch(current.branch).label}</>, { tone: 'success', action: { label: 'Undo', onClick: () => update(before.id, before) } });
        }} />
      )}
      {current && modal?.kind === 'review' && (
        <ReviewModal item={current} onClose={() => setModal(null)} onDecide={(d) => {
          update(current.id, { state: 'done' });
          setModal(null);
          toast.show(<>{d} · {branch(current.branch).label}</>, { tone: 'success', action: { label: 'Undo', onClick: () => update(current.id, { state: 'open' }) } });
        }} />
      )}
    </section>
  );
});

function ItemSummary({ item }: { item: UpcomingItem }) {
  const p = person(item.owner);
  const b = branch(item.branch);
  return (
    <dl className="summary">
      <div><dt>Item</dt><dd><KindBar kind={item.kind} />{KIND_LABEL[item.kind]}</dd></div>
      <div><dt>Branch</dt><dd>{b.label} · {b.city}</dd></div>
      <div><dt>Due</dt><dd>{formatDate(item.due, { day: 'numeric', month: 'long', year: 'numeric' })} <StatusPill due={item.due} /></dd></div>
      <div><dt>Responsible</dt><dd><span className="initials" style={{ background: p.tone }}>{p.initials}</span>{p.name}</dd></div>
    </dl>
  );
}

function PayModal({ item, currency, onClose, onPaid }: { item: UpcomingItem; currency: Currency; onClose: () => void; onPaid: (gel: number) => void }) {
  const [val, setVal] = useState((item.amount ?? 0).toFixed(2));
  const [paying, setPaying] = useState(false);
  const num = Number(val.replace(/,/g, ''));
  const valid = Number.isFinite(num) && num > 0;
  return (
    <Modal open onClose={onClose} title={`Pay ${KIND_LABEL[item.kind].toLowerCase()}`}
      footer={<><Button variant="inset" onClick={onClose}>Cancel</Button><Button variant="primary" loading={paying} disabled={!valid} onClick={() => { setPaying(true); setTimeout(() => onPaid(num), 900); }}>Pay {valid ? money(num, 'GEL') : ''}</Button></>}>
      <ItemSummary item={item} />
      <label className="field">
        <span className="t-body-m">Amount (GEL)</span>
        <span className="field__input"><span className="muted">₾</span><input data-autofocus inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} aria-invalid={!valid} /></span>
        <span className="t-small muted">{item.needsAmount ? 'This is an estimate. Change it to match the bill.' : currency !== 'GEL' ? `About ${money(num || 0, currency)} at today’s rate.` : 'Paid from the company account linked in Accounting.'}</span>
      </label>
    </Modal>
  );
}

function ReviewModal({ item, onClose, onDecide }: { item: UpcomingItem; onClose: () => void; onDecide: (d: string) => void }) {
  const [choice, setChoice] = useState<'a' | 'b' | null>(null);
  const [saving, setSaving] = useState(false);
  const notice = item.kind === 'notice';
  const opts = notice
    ? [{ id: 'a' as const, title: 'Keep the lease', body: 'No notice is sent. The lease continues.' }, { id: 'b' as const, title: 'Send notice', body: 'Tell the landlord you will not renew.' }]
    : [{ id: 'a' as const, title: 'Renew the lease', body: 'Start a renewal with the landlord.' }, { id: 'b' as const, title: 'End the lease', body: 'Plan the move-out for the end date.' }];
  return (
    <Modal open onClose={onClose} title={notice ? 'Notice deadline' : 'Lease ends'}
      footer={<><Button variant="inset" onClick={onClose}>Decide later</Button>
        <Button variant="dark" disabled={!choice} loading={saving} onClick={() => { setSaving(true); setTimeout(() => onDecide(opts.find((o) => o.id === choice)!.title), 700); }}>Confirm</Button></>}>
      <ItemSummary item={item} />
      <div className="choices" role="radiogroup" aria-label="Decision">
        {opts.map((o) => (
          <button key={o.id} role="radio" aria-checked={choice === o.id} className={cx('choice', choice === o.id && 'is-selected')} onClick={() => setChoice(o.id)}>
            <span className="choice__radio" aria-hidden="true" /><span className="stack"><span className="t-body-m">{o.title}</span><span className="t-small muted">{o.body}</span></span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
