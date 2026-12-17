import type { IconSvgElement } from '@hugeicons/react';
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { branch, BRANCHES, isLease, KIND_LABEL, PEOPLE, person, type Currency, type Kind, type UpcomingItem } from '../data/mock';
import { Alert02Icon, ArrowRight01Icon, ContractsIcon, DropletIcon, FlashIcon, InboxIcon, Money04Icon, PreferenceHorizontalIcon, RefreshIcon, Search01Icon, SearchRemoveIcon } from '../icons';
import { cx, daysUntil, dueLabel, formatDate, money } from '../lib/format';
import { Button, Dropdown, Icon, Modal, Skeleton } from './ui';
import { useToast } from './Toast';

export const KIND_ICON: Record<Kind, IconSvgElement> = { electricity: FlashIcon, water: DropletIcon, rent: Money04Icon, lease_end: ContractsIcon, notice: ContractsIcon };
type Tab = 'all' | 'overdue' | 'payments' | 'lease';
type TypeFilter = 'any' | 'electricity' | 'water' | 'rent';
type StatusFilter = 'any' | 'overdue' | 'week' | 'later';
const PAGE = 6;

export function StatusChip({ due }: { due: string }) {
  const d = daysUntil(due);
  const tone = d < 0 ? 'danger' : d <= 7 ? 'warning' : 'neutral';
  return <span className={cx('chip', `chip--${tone}`)}><span className="chip__dot" aria-hidden="true" />{dueLabel(due)}</span>;
}

export function KindIcon({ kind, size = 32 }: { kind: Kind; size?: number }) {
  return <span className={cx('kind-icon', `kind--${kind}`)} style={{ width: size, height: size }}><Icon icon={KIND_ICON[kind]} size={size === 32 ? 16 : 14} /></span>;
}

function pagesFor(cur: number, last: number): (number | '…')[] {
  if (last <= 4) return Array.from({ length: last }, (_, i) => i + 1);
  if (cur <= 3) return [1, 2, 3, '…', last];
  if (cur >= last - 2) return [1, '…', last - 2, last - 1, last];
  return [1, '…', cur, '…', last];
}

interface Props {
  items: UpcomingItem[]; setItems: (fn: (prev: UpcomingItem[]) => UpcomingItem[]) => void; currency: Currency;
  status: 'loading' | 'success' | 'error'; onRetry: () => void; tab: Tab; setTab: (t: Tab) => void;
  branchFilter: string; setBranchFilter: (b: string) => void; openBill: string | null; clearOpenBill: () => void; forceEmpty?: boolean;
}

export const Upcoming = forwardRef<HTMLElement, Props>(function Upcoming({ items, setItems, currency, status, onRetry, tab, setTab, branchFilter, setBranchFilter, openBill, clearOpenBill, forceEmpty }, ref) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [owner, setOwner] = useState('all');
  const [type, setType] = useState<TypeFilter>('any');
  const [when, setWhen] = useState<StatusFilter>('any');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<{ kind: 'amount' | 'pay' | 'review'; id: string } | null>(null);
  const tableTop = useRef<HTMLDivElement>(null);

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
    if (when === 'overdue' && d >= 0) return false;
    if (when === 'week' && (d < 0 || d > 7)) return false;
    if (when === 'later' && d <= 7) return false;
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
    if (it && it.state === 'open') setModal({ kind: it.needsAmount ? 'amount' : isLease(it.kind) ? 'review' : 'pay', id: it.id });
    clearOpenBill();
  }, [openBill, items, clearOpenBill]);

  const last = Math.max(1, Math.ceil(filtered.length / PAGE));
  const cur = Math.min(page, last);
  const rows = filtered.slice((cur - 1) * PAGE, cur * PAGE);
  const from = filtered.length ? (cur - 1) * PAGE + 1 : 0;
  const to = Math.min(cur * PAGE, filtered.length);
  const extraFilters = (type !== 'any' ? 1 : 0) + (when !== 'any' ? 1 : 0);
  const anyFilter = q || owner !== 'all' || branchFilter !== 'all' || extraFilters > 0;
  const clearAll = () => { setQ(''); setOwner('all'); setBranchFilter('all'); setType('any'); setWhen('any'); };
  const goPage = (p: number) => { setPage(p); tableTop.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };

  const update = (id: string, patch: Partial<UpcomingItem>) => setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const current = modal ? items.find((i) => i.id === modal.id) : undefined;

  return (
    <section className="card upcoming" aria-labelledby="upcoming-title" ref={ref} id="upcoming">
      <div className="upcoming__head">
        <div className="upcoming__title">
          <div className="title-row"><h2 id="upcoming-title" className="t-panel">Upcoming</h2><span className="count count--blue tabular">{counts.all}</span></div>
          <p className="t-body-l muted">Due within 2 months</p>
        </div>
        <div className="upcoming__tools">
          <label className="search">
            <Icon icon={Search01Icon} size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search upcoming items" />
          </label>
          <Dropdown label="Responsible" width={220}
            items={[{ id: 'all', label: 'All', selected: owner === 'all' }, ...PEOPLE.map((p) => ({ id: p.id, label: p.name, selected: owner === p.id }))]}
            onSelect={setOwner}
            trigger={({ open: o, toggle, ref: r }) => (
              <Button ref={r} variant="outline" className={cx('btn--tool', o && 'is-open', owner !== 'all' && 'is-filtered')} title={`Responsible: ${owner === 'all' ? 'All' : person(owner).name}`} trailing="chevron" onClick={toggle} aria-expanded={o} aria-haspopup="menu">
                Responsible: {owner === 'all' ? 'All' : person(owner).name}
              </Button>
            )} />
          <Dropdown label="Branch" width={260}
            items={[{ id: 'all', label: 'All', selected: branchFilter === 'all' }, ...BRANCHES.map((b) => ({ id: b.id, label: b.label, hint: b.city, selected: branchFilter === b.id }))]}
            onSelect={setBranchFilter}
            trigger={({ open: o, toggle, ref: r }) => (
              <Button ref={r} variant="outline" className={cx('btn--tool', o && 'is-open', branchFilter !== 'all' && 'is-filtered')} title={`Branch: ${branchFilter === 'all' ? 'All' : branch(branchFilter).label}`} trailing="chevron" onClick={toggle} aria-expanded={o} aria-haspopup="menu">
                Branch: {branchFilter === 'all' ? 'All' : branch(branchFilter).label}
              </Button>
            )} />
          <Dropdown label="Filter" align="right" width={260}
            trigger={({ open: o, toggle, ref: r }) => (
              <Button ref={r} variant="outline" className={cx('btn--tool', o && 'is-open', extraFilters > 0 && 'is-filtered')} trailing={PreferenceHorizontalIcon} onClick={toggle} aria-label="Filter" aria-expanded={o} aria-haspopup="menu">
                <span className="filter-label">Filter</span>{extraFilters > 0 && <span className="filter-count">{extraFilters}</span>}
              </Button>
            )}>
            <p className="menu__header t-caption-m muted">Type</p>
            {([['any', 'All types'], ['electricity', 'Electricity'], ['water', 'Water'], ['rent', 'Rent']] as [TypeFilter, string][]).map(([id, label]) => (
              <button key={id} role="menuitemradio" aria-checked={type === id} tabIndex={-1} className={cx('menu__item', type === id && 'is-selected')} onClick={() => setType(id)}>
                <span className="menu__radio" aria-hidden="true" /><span className="menu__label">{label}</span>
              </button>
            ))}
            <p className="menu__header t-caption-m muted">Due</p>
            {([['any', 'Any time'], ['overdue', 'Overdue'], ['week', 'In the next 7 days'], ['later', 'Later']] as [StatusFilter, string][]).map(([id, label]) => (
              <button key={id} role="menuitemradio" aria-checked={when === id} tabIndex={-1} className={cx('menu__item', when === id && 'is-selected')} onClick={() => setWhen(id)}>
                <span className="menu__radio" aria-hidden="true" /><span className="menu__label">{label}</span>
              </button>
            ))}
            {extraFilters > 0 && <div className="menu__foot"><button className="link" onClick={() => { setType('any'); setWhen('any'); }}>Clear filters</button></div>}
          </Dropdown>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Show">
        {([['all', 'All'], ['overdue', 'Overdue'], ['payments', 'Payments'], ['lease', 'Lease decisions']] as [Tab, string][]).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={cx('tab', tab === id && 'is-active')} onClick={() => setTab(id)}>
            {label}<span className="tab__n tabular">{status === 'success' ? counts[id] : '–'}</span>
          </button>
        ))}
      </div>

      <div className="table" role="table" aria-label="Upcoming payments and lease decisions" aria-rowcount={filtered.length + 1} ref={tableTop}>
        <div className="tr tr--head" role="row">
          <span className="td td--pad" aria-hidden="true" />
          <span className="td td--item" role="columnheader">Item</span>
          <span className="td td--branch" role="columnheader">Branch</span>
          <span className="td td--due" role="columnheader">Due</span>
          <span className="td td--owner" role="columnheader">Responsible</span>
          <span className="td td--amount" role="columnheader">Amount</span>
          <span className="td td--status" role="columnheader">Status</span>
          <span className="td td--action" role="columnheader"><span className="sr-only">Action</span></span>
        </div>

        {status === 'loading' && Array.from({ length: PAGE }, (_, i) => (
          <div key={i} className="tr tr--row tr--skeleton" role="row" style={{ animationDelay: `${i * 60}ms` }}>
            <span className="td td--pad" />
            <span className="td td--item"><Skeleton w={32} h={32} r={16} /><Skeleton w={80} h={14} /></span>
            <span className="td td--branch"><Skeleton w={130} h={14} /></span>
            <span className="td td--due"><Skeleton w={44} h={14} /></span>
            <span className="td td--owner"><Skeleton w={26} h={26} r={13} /><Skeleton w={64} h={14} /></span>
            <span className="td td--amount"><Skeleton w={70} h={14} /></span>
            <span className="td td--status"><Skeleton w={100} h={25} r={13} /></span>
            <span className="td td--action"><Skeleton w={84} h={34} r={17} /></span>
          </div>
        ))}

        {status === 'error' && (
          <div className="table__state" role="row"><span role="cell" className="state">
            <span className="state__icon state__icon--red"><Icon icon={Alert02Icon} size={22} /></span>
            <span className="t-tile">Couldn’t load upcoming items</span>
            <span className="t-body muted">Check your connection and try again.</span>
            <Button variant="dark" size="sm" leading={RefreshIcon} onClick={onRetry}>Try again</Button>
          </span></div>
        )}

        {status === 'success' && rows.length === 0 && (
          <div className="table__state" role="row"><span role="cell" className="state">
            <span className="state__icon"><Icon icon={anyFilter ? SearchRemoveIcon : InboxIcon} size={22} /></span>
            <span className="t-tile">{anyFilter ? 'Nothing matches these filters' : tab === 'overdue' ? 'Nothing is overdue' : 'You’re all caught up'}</span>
            <span className="t-body muted">{anyFilter ? 'Try another search or clear the filters.' : 'New payments and lease decisions will show up here.'}</span>
            {anyFilter && <Button variant="inset" size="sm" onClick={clearAll}>Clear filters</Button>}
          </span></div>
        )}

        {status === 'success' && rows.map((i, n) => {
          const p = person(i.owner);
          const action = i.needsAmount ? 'amount' : isLease(i.kind) ? 'review' : 'pay';
          return (
            <div key={i.id} className="tr tr--row" role="row" style={{ animationDelay: `${n * 40}ms` }}>
              <span className="td td--pad" aria-hidden="true" />
              <span className="td td--item" role="cell"><KindIcon kind={i.kind} /><span className="stack"><span className="t-body-lm truncate">{KIND_LABEL[i.kind]}</span><span className="item-sub t-small muted truncate">{branch(i.branch).label}</span></span></span>
              <span className="td td--branch t-body-l" role="cell"><span className="truncate">{branch(i.branch).label}</span></span>
              <span className="td td--due t-body-l tabular" role="cell">{formatDate(i.due)}</span>
              <span className="td td--owner" role="cell"><span className="initials" style={{ background: p.tone }}>{p.initials}</span><span className="t-body-l truncate">{p.name}</span></span>
              <span className="td td--amount tabular" role="cell">
                {isLease(i.kind) ? <span className="t-body-lm">—</span> : i.amount == null ? <span className="amount-missing">Amount to enter</span> : <span className="t-body-lsb">{money(i.amount, currency)}</span>}
              </span>
              <span className="td td--status" role="cell"><StatusChip due={i.due} /></span>
              <span className="td td--action" role="cell">
                <Button variant="inset" className="btn--row" onClick={() => setModal({ kind: action, id: i.id })}
                  aria-label={`${action === 'amount' ? 'Add amount' : action === 'pay' ? 'Pay' : 'Review'}: ${KIND_LABEL[i.kind]}, ${branch(i.branch).label}`}>
                  {action === 'amount' ? 'Add amount' : action === 'pay' ? 'Pay' : 'Review'}
                </Button>
              </span>
            </div>
          );
        })}
      </div>

      <div className="upcoming__foot">
        <p className="t-body muted grow" aria-live="polite">{status === 'success' ? `Showing ${from}–${to} of ${filtered.length}` : status === 'loading' ? 'Loading…' : ' '}</p>
        {last > 1 && status === 'success' && (
          <nav className="pager" aria-label="Pages">
            {pagesFor(cur, last).map((p, k) => p === '…'
              ? <span key={'e' + k} className="pager__btn pager__gap" aria-hidden="true">…</span>
              : <button key={p} className={cx('pager__btn', p === cur && 'is-active')} aria-current={p === cur ? 'page' : undefined} aria-label={`Page ${p}`} onClick={() => goPage(p)}>{p}</button>)}
            <button className="pager__btn pager__next" aria-label="Next page" disabled={cur >= last} onClick={() => goPage(cur + 1)}><Icon icon={ArrowRight01Icon} size={18} /></button>
          </nav>
        )}
      </div>

      {/* ---- modals ---- */}
      {current && modal?.kind === 'amount' && (
        <AmountModal item={current} currency={currency} onClose={() => setModal(null)} onSave={(amount) => {
          update(current.id, { amount, needsAmount: false });
          setModal(null);
          toast.show(<>Amount saved · <b>{KIND_LABEL[current.kind]}</b>, {branch(current.branch).label}</>, { tone: 'success' });
        }} />
      )}
      {current && modal?.kind === 'pay' && (
        <PayModal item={current} currency={currency} onClose={() => setModal(null)} onPaid={() => {
          update(current.id, { state: 'paid' });
          setModal(null);
          toast.show(<>Paid {money(current.amount ?? 0, currency)} · {branch(current.branch).label}</>, { tone: 'success', action: { label: 'Undo', onClick: () => update(current.id, { state: 'open' }) } });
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

function ItemSummary({ item, currency }: { item: UpcomingItem; currency: Currency }) {
  const p = person(item.owner);
  return (
    <dl className="summary">
      <div><dt>Item</dt><dd><KindIcon kind={item.kind} size={24} />{KIND_LABEL[item.kind]}</dd></div>
      <div><dt>Branch</dt><dd>{branch(item.branch).label}</dd></div>
      <div><dt>Due</dt><dd>{formatDate(item.due, { day: 'numeric', month: 'long', year: 'numeric' })} <StatusChip due={item.due} /></dd></div>
      <div><dt>Responsible</dt><dd><span className="initials" style={{ background: p.tone }}>{p.initials}</span>{p.name}</dd></div>
      {!isLease(item.kind) && item.amount != null && <div><dt>Amount</dt><dd className="t-body-lsb tabular">{money(item.amount, currency)}</dd></div>}
    </dl>
  );
}

function AmountModal({ item, currency, onClose, onSave }: { item: UpcomingItem; currency: Currency; onClose: () => void; onSave: (gel: number) => void }) {
  const [val, setVal] = useState(item.amount != null ? item.amount.toFixed(2) : '');
  const [saving, setSaving] = useState(false);
  const num = Number(val.replace(/,/g, ''));
  const valid = val.trim() !== '' && Number.isFinite(num) && num > 0;
  return (
    <Modal open onClose={onClose} title="Add amount" icon={<KindIcon kind={item.kind} />}
      footer={<><Button variant="inset" onClick={onClose}>Cancel</Button><Button variant="dark" loading={saving} disabled={!valid} onClick={() => { setSaving(true); setTimeout(() => onSave(num), 700); }}>Save amount</Button></>}>
      <ItemSummary item={{ ...item, amount: null }} currency={currency} />
      <label className="field">
        <span className="t-body-m">Bill amount (GEL)</span>
        <span className="field__input"><span className="muted">₾</span><input data-autofocus inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} placeholder="0.00" aria-invalid={val !== '' && !valid} /></span>
        <span className="t-small muted">{item.amount != null ? 'Pre-filled with the estimate. Change it to match the bill.' : 'Enter the amount from the bill.'}</span>
      </label>
    </Modal>
  );
}

function PayModal({ item, currency, onClose, onPaid }: { item: UpcomingItem; currency: Currency; onClose: () => void; onPaid: () => void }) {
  const [paying, setPaying] = useState(false);
  return (
    <Modal open onClose={onClose} title={`Pay ${KIND_LABEL[item.kind].toLowerCase()}`} icon={<KindIcon kind={item.kind} />}
      footer={<><Button variant="inset" onClick={onClose}>Cancel</Button><Button variant="primary" loading={paying} onClick={() => { setPaying(true); setTimeout(onPaid, 900); }} data-autofocus>Pay {money(item.amount ?? 0, currency)}</Button></>}>
      <ItemSummary item={item} currency={currency} />
      <p className="t-small muted">The payment goes from the company account linked in Accounting.</p>
    </Modal>
  );
}

function ReviewModal({ item, onClose, onDecide }: { item: UpcomingItem; onClose: () => void; onDecide: (d: string) => void }) {
  const [choice, setChoice] = useState<'renew' | 'end' | null>(null);
  const [saving, setSaving] = useState(false);
  const notice = item.kind === 'notice';
  const opts = notice
    ? [{ id: 'renew' as const, title: 'Keep the lease', body: 'No notice is sent. The lease continues.' }, { id: 'end' as const, title: 'Send notice', body: 'Tell the landlord you will not renew.' }]
    : [{ id: 'renew' as const, title: 'Renew the lease', body: 'Start a renewal with the landlord.' }, { id: 'end' as const, title: 'End the lease', body: 'Plan the move-out for the end date.' }];
  return (
    <Modal open onClose={onClose} title={notice ? 'Notice deadline' : 'Lease ends'} icon={<KindIcon kind={item.kind} />}
      footer={<><Button variant="inset" onClick={onClose}>Decide later</Button>
        <Button variant="dark" disabled={!choice} loading={saving} onClick={() => { setSaving(true); setTimeout(() => onDecide(opts.find((o) => o.id === choice)!.title), 700); }}>Confirm</Button></>}>
      <ItemSummary item={item} currency="GEL" />
      <div className="choices" role="radiogroup" aria-label="Decision">
        {opts.map((o) => (
          <button key={o.id} role="radio" aria-checked={choice === o.id} className={cx('choice', choice === o.id && 'is-selected')} onClick={() => setChoice(o.id)} data-autofocus={o.id === 'renew' || undefined}>
            <span className="choice__radio" aria-hidden="true" /><span className="stack"><span className="t-body-m">{o.title}</span><span className="t-small muted">{o.body}</span></span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
