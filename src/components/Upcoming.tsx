import {
  Alert02Icon, ArrowDown02Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowRight02Icon, ArrowUp02Icon, Calendar03Icon,
  CheckmarkCircle02Icon, DropletIcon, FlashIcon, InboxIcon, Money04Icon, RefreshIcon, Search01Icon, SearchRemoveIcon, Cancel01Icon, Tick02Icon,
} from '../icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isLease, KIND_LABEL, type Currency, type ItemKind, type UpcomingItem } from '../data/mock';
import { cx, daysUntil, formatDate, inDays, money } from '../lib/format';
import { useToast } from './Toast';
import { Button, Dropdown, Icon, IconButton, Modal, Skeleton, StatusChip, Tooltip, type Tone } from './ui';

type Tab = 'all' | 'overdue' | 'payments' | 'leases';
type SortKey = 'due' | 'amount';
const PAGE = 7;

const KIND_ICON: Record<ItemKind, { icon: IconSvgElement; tone: string }> = {
  lease_end: { icon: Calendar03Icon, tone: 'orange' },
  notice: { icon: Calendar03Icon, tone: 'orange' },
  rent: { icon: Money04Icon, tone: 'violet' },
  electricity: { icon: FlashIcon, tone: 'green' },
  water: { icon: DropletIcon, tone: 'blue' },
};

export function statusOf(it: UpcomingItem): { tone: Tone; label: string } {
  if (it.state === 'paid') return { tone: 'success', label: 'Paid' };
  if (it.state === 'reviewed') return { tone: 'info', label: 'Reviewed' };
  const d = daysUntil(it.due);
  if (d < 0) return { tone: 'danger', label: inDays(it.due) };
  if (d <= 7) return { tone: isLease(it.kind) ? 'danger' : 'warning', label: inDays(it.due) };
  return { tone: 'neutral', label: inDays(it.due) };
}

interface Props {
  items: UpcomingItem[]; currency: Currency; status: 'loading' | 'success' | 'error'; onRetry: () => void; forceEmpty: boolean;
  branch: string; setBranch: (b: string) => void; onPay: (id: string) => void; onUndoPay: (id: string) => void; onReview: (id: string) => void;
}

export function Upcoming({ items, currency, status, onRetry, forceEmpty, branch, setBranch, onPay, onUndoPay, onReview }: Props) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [resp, setResp] = useState('Anyone');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'due', dir: 'asc' });
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false); // short refetch after filter changes
  const [payTarget, setPayTarget] = useState<UpcomingItem | null>(null);
  const [paying, setPaying] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<UpcomingItem | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // simulate a quick refetch whenever the view changes
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setBusy(true);
    const t = setTimeout(() => setBusy(false), 420);
    return () => clearTimeout(t);
  }, [tab, resp, branch, sort, page]);
  useEffect(() => { setPage(1); }, [tab, resp, branch, query]);

  const base = useMemo(() => (forceEmpty ? [] : items).filter((it) => {
    const q = query.trim().toLowerCase();
    const text = `${KIND_LABEL[it.kind]} ${it.branch} ${it.city}`.toLowerCase();
    return (!q || text.includes(q)) && (resp === 'Anyone' || it.responsible === resp) && (branch === 'All' || it.branch === branch || it.city === branch);
  }), [items, query, resp, branch, forceEmpty]);

  const counts = {
    all: base.length,
    overdue: base.filter((i) => i.state === 'open' && daysUntil(i.due) < 0).length,
    payments: base.filter((i) => !isLease(i.kind)).length,
    leases: base.filter((i) => isLease(i.kind)).length,
  };
  const rows = useMemo(() => {
    const r = base.filter((i) => tab === 'all' || (tab === 'overdue' ? i.state === 'open' && daysUntil(i.due) < 0 : tab === 'payments' ? !isLease(i.kind) : isLease(i.kind)));
    const m = sort.dir === 'asc' ? 1 : -1;
    return r.sort((a, b) => sort.key === 'due' ? (a.due.localeCompare(b.due) || (isLease(a.kind) ? -1 : 1)) * m : ((a.amount ?? -1) - (b.amount ?? -1)) * m);
  }, [base, tab, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice((page - 1) * PAGE, page * PAGE);
  const loading = status === 'loading' || busy;

  const responsibles = ['Anyone', ...Array.from(new Set(items.map((i) => i.responsible)))];
  const cities = Array.from(new Set(items.map((i) => i.city)));
  const branches = Array.from(new Set(items.map((i) => i.branch))).sort();
  const filtersOn = query || resp !== 'Anyone' || branch !== 'All';
  const clearFilters = () => { setQuery(''); setResp('Anyone'); setBranch('All'); searchRef.current?.focus(); };
  const toggleSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  const sortIcon = (key: SortKey) => (sort.key === key && sort.dir === 'desc' ? ArrowDown02Icon : ArrowUp02Icon);

  const confirmPay = () => {
    if (!payTarget) return;
    setPaying(true);
    setTimeout(() => {
      const it = payTarget;
      onPay(it.id); setPaying(false); setPayTarget(null);
      toast.show(<><b>{money(it.amount ?? 0, currency)}</b> paid for {KIND_LABEL[it.kind].toLowerCase()} · {it.branch}</>, { tone: 'success', action: { label: 'Undo', onClick: () => onUndoPay(it.id) } });
    }, 1300);
  };

  const TABS: { id: Tab; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'overdue', label: 'Overdue' }, { id: 'payments', label: 'Payments' }, { id: 'leases', label: 'Leases' }];

  return (
    <section className="card upcoming" aria-labelledby="upcoming-title">
      <div className={cx('progress', loading && status !== 'error' && 'is-active')} aria-hidden="true" />
      <div className="upcoming__head">
        <div>
          <div className="title-row">
            <h2 id="upcoming-title" className="t-panel">Upcoming</h2>
            <span className="count count--blue">{status === 'success' ? counts.all : '–'}</span>
          </div>
          <p className="t-body-l muted">Payments and lease decisions — overdue first, then the next two months</p>
        </div>
        <a className="link link--arrow" href="#payments">Open payments <Icon icon={ArrowRight02Icon} size={16} /></a>
      </div>

      <div className="tabs" role="tablist" aria-label="Filter upcoming items">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={cx('tab', tab === t.id && 'is-active')} onClick={() => setTab(t.id)} disabled={status !== 'success'}>
            {t.label}<span className="tab__count">{status === 'success' ? counts[t.id] : '·'}</span>
          </button>
        ))}
      </div>

      <div className="filters">
        <label className={cx('field', query && 'has-value')}>
          <Icon icon={Search01Icon} size={18} />
          <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter this list" aria-label="Filter this list" disabled={status !== 'success'} />
          {query && <button className="field__clear" onClick={() => { setQuery(''); searchRef.current?.focus(); }} aria-label="Clear filter"><Icon icon={Cancel01Icon} size={14} /></button>}
        </label>
        <Dropdown label="Responsible" align="right" width={230}
          items={responsibles.map((r) => ({ id: r, label: r, selected: r === resp }))} onSelect={setResp}
          trigger={(p) => <Button ref={p.ref} aria-expanded={p['aria-expanded']} aria-haspopup="menu" onClick={p.toggle} variant="outline" trailing="chevron" disabled={status !== 'success'} className={cx(p.open && 'is-open', resp !== 'Anyone' && 'is-filtered')}>Responsible: {resp}</Button>} />
        <Dropdown label="Branch" align="right" width={260}
          items={[{ id: 'All', label: 'All branches', selected: branch === 'All' },
            ...cities.map((c) => ({ id: c, label: `All in ${c}`, selected: branch === c })),
            ...branches.map((b) => ({ id: b, label: b, selected: branch === b }))]}
          onSelect={setBranch}
          trigger={(p) => <Button ref={p.ref} aria-expanded={p['aria-expanded']} aria-haspopup="menu" onClick={p.toggle} variant="outline" trailing="chevron" disabled={status !== 'success'} className={cx(p.open && 'is-open', branch !== 'All' && 'is-filtered')}>Branch: {branch === 'All' ? 'All' : branch}</Button>} />
      </div>

      <div className="table" role="table" aria-busy={loading} aria-rowcount={rows.length}>
        <div className="tr tr--head" role="row">
          <div className="td td--item" role="columnheader">Item</div>
          <div className="td td--due" role="columnheader" aria-sort={sort.key === 'due' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
            <button className="sort" onClick={() => toggleSort('due')} disabled={status !== 'success'}>Due date <Icon icon={sortIcon('due')} size={14} /></button>
          </div>
          <div className="td td--status" role="columnheader">Status</div>
          <div className="td td--prio" role="columnheader">Priority</div>
          <div className="td td--amount" role="columnheader">Amount</div>
          <div className="td td--action" role="columnheader"><span className="sr-only">Action</span></div>
        </div>

        {status === 'error' ? (
          <div className="state state--error" role="alert">
            <span className="state__icon state__icon--danger"><Icon icon={Alert02Icon} size={24} /></span>
            <p className="t-tile">Couldn’t load upcoming items</p>
            <p className="t-small muted">Check your connection and try again. Nothing you entered was lost.</p>
            <Button variant="dark" leading={RefreshIcon} onClick={onRetry}>Try again</Button>
          </div>
        ) : loading ? (
          Array.from({ length: PAGE }).map((_, i) => (
            <div className="tr tr--skeleton" role="row" key={i} style={{ animationDelay: `${i * 60}ms` }}>
              <div className="td td--item"><Skeleton w={36} h={36} r={999} /><span className="stack"><Skeleton w={90} h={14} /><Skeleton w={150} h={12} /></span></div>
              <div className="td td--due"><Skeleton w={84} /></div>
              <div className="td td--status"><Skeleton w={72} h={22} r={999} /></div>
              <div className="td td--prio"><Skeleton w={52} /></div>
              <div className="td td--amount"><Skeleton w={76} /></div>
              <div className="td td--action"><Skeleton w={64} h={40} r={999} /></div>
            </div>
          ))
        ) : view.length === 0 ? (
          tab === 'overdue' && !filtersOn ? (
            <div className="state">
              <span className="state__icon state__icon--success"><Icon icon={CheckmarkCircle02Icon} size={24} /></span>
              <p className="t-tile">Nothing overdue</p>
              <p className="t-small muted">Every payment and lease decision is on time.</p>
            </div>
          ) : filtersOn ? (
            <div className="state">
              <span className="state__icon"><Icon icon={SearchRemoveIcon} size={24} /></span>
              <p className="t-tile">No items match these filters</p>
              <p className="t-small muted">{query ? <>Nothing found for “{query}”. </> : null}Try another branch or person.</p>
              <Button variant="outline" onClick={clearFilters}>Clear filters</Button>
            </div>
          ) : (
            <div className="state">
              <span className="state__icon"><Icon icon={InboxIcon} size={24} /></span>
              <p className="t-tile">You’re all caught up</p>
              <p className="t-small muted">Nothing to pay or decide in the next two months.</p>
            </div>
          )
        ) : (
          view.map((it, i) => {
            const st = statusOf(it); const k = KIND_ICON[it.kind]; const done = it.state !== 'open';
            return (
              <div className={cx('tr', 'tr--row', done && 'is-done')} role="row" key={it.id} style={{ animationDelay: `${i * 40}ms` }}>
                <div className="td td--item" role="cell">
                  <span className={cx('type-icon', `type-icon--${k.tone}`)}><Icon icon={k.icon} size={18} /></span>
                  <span className="stack truncate"><span className="t-button truncate">{KIND_LABEL[it.kind]}</span><span className="t-small muted truncate">{it.branch} · {it.city}</span></span>
                </div>
                <div className="td td--due t-body-l" role="cell">{formatDate(it.due)}</div>
                <div className="td td--status" role="cell"><StatusChip tone={st.tone}>{st.label}</StatusChip></div>
                <div className="td td--prio t-body-l" role="cell">
                  <Tooltip text={it.priority === 'high' ? 'High priority — needs a decision' : 'Low priority'}>
                    <span className="prio" tabIndex={0}><PrioBars high={it.priority === 'high'} />{it.priority === 'high' ? 'High' : 'Low'}</span>
                  </Tooltip>
                </div>
                <div className={cx('td td--amount t-button tabular', it.amount == null && 'muted')} role="cell">{it.amount == null ? '—' : money(it.amount, currency)}</div>
                <div className="td td--action" role="cell">
                  {it.state === 'paid' ? <Button variant="ghost" size="sm" leading={Tick02Icon} disabled>Paid</Button>
                    : it.state === 'reviewed' ? <Button variant="ghost" size="sm" leading={Tick02Icon} disabled>Done</Button>
                    : isLease(it.kind) ? <Button variant="inset" size="sm" onClick={() => setReviewTarget(it)}>Review</Button>
                    : <Button variant="inset" size="sm" onClick={() => setPayTarget(it)} aria-label={`Pay ${money(it.amount ?? 0, currency)} ${KIND_LABEL[it.kind]} for ${it.branch}`}>Pay</Button>}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="upcoming__foot">
        <span className="t-body muted">{status === 'success' && rows.length ? `Showing ${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, rows.length)} of ${rows.length}` : status === 'success' ? 'No items' : 'Loading…'}</span>
        <div className="pager">
          <span className="t-body muted">Page {status === 'success' ? page : 1} of {status === 'success' ? pages : '–'}</span>
          <IconButton icon={ArrowLeft01Icon} label="Previous page" disabled={page <= 1 || status !== 'success'} onClick={() => setPage((p) => p - 1)} tooltip="top" />
          <IconButton icon={ArrowRight01Icon} label="Next page" disabled={page >= pages || status !== 'success'} onClick={() => setPage((p) => p + 1)} tooltip="top" />
        </div>
      </div>

      <Modal open={!!payTarget} onClose={() => !paying && setPayTarget(null)} title="Confirm payment"
        icon={<span className="type-icon type-icon--violet"><Icon icon={Money04Icon} size={18} /></span>}
        footer={<><Button variant="outline" onClick={() => setPayTarget(null)} disabled={paying}>Cancel</Button><Button variant="primary" onClick={confirmPay} loading={paying} data-autofocus>{paying ? 'Paying…' : `Pay ${money(payTarget?.amount ?? 0, currency)}`}</Button></>}>
        {payTarget && (
          <dl className="summary">
            <div><dt>Payment</dt><dd>{KIND_LABEL[payTarget.kind]}</dd></div>
            <div><dt>Branch</dt><dd>{payTarget.branch} · {payTarget.city}</dd></div>
            <div><dt>Due</dt><dd>{formatDate(payTarget.due)} <span className="muted">({inDays(payTarget.due).toLowerCase()})</span></dd></div>
            <div><dt>Responsible</dt><dd>{payTarget.responsible}</dd></div>
            <div className="summary__total"><dt>Amount</dt><dd className="tabular">{money(payTarget.amount ?? 0, currency)}</dd></div>
          </dl>
        )}
      </Modal>

      <Modal open={!!reviewTarget} onClose={() => setReviewTarget(null)} title={reviewTarget ? `${KIND_LABEL[reviewTarget.kind]} · ${reviewTarget.branch}` : ''}
        icon={<span className="type-icon type-icon--orange"><Icon icon={Calendar03Icon} size={18} /></span>}
        footer={<><Button variant="outline" onClick={() => { toast.show('Opening the lease…'); }}>Open lease</Button><Button variant="dark" data-autofocus onClick={() => { const it = reviewTarget!; onReview(it.id); setReviewTarget(null); toast.show(<>{KIND_LABEL[it.kind]} for <b>{it.branch}</b> marked as reviewed.</>, { tone: 'success' }); }}>Mark as reviewed</Button></>}>
        {reviewTarget && (
          <>
            <p className="t-body-l">{reviewTarget.kind === 'notice' ? 'Send notice to the landlord before this date to keep your options open.' : 'The lease ends on this date. Decide whether to renew or end it.'}</p>
            <dl className="summary">
              <div><dt>Date</dt><dd>{formatDate(reviewTarget.due)} <StatusChip tone={statusOf(reviewTarget).tone}>{inDays(reviewTarget.due)}</StatusChip></dd></div>
              <div><dt>Branch</dt><dd>{reviewTarget.branch} · {reviewTarget.city}</dd></div>
              <div><dt>Responsible</dt><dd>{reviewTarget.responsible}</dd></div>
            </dl>
          </>
        )}
      </Modal>
    </section>
  );
}

function PrioBars({ high }: { high: boolean }) {
  return <span className={cx('bars', high && 'bars--high')} aria-hidden="true"><i /><i /><i /></span>;
}
