import { ArrowRight02Icon, Calendar03Icon, Store01Icon, UserGroupIcon } from '../icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useEffect, useState, type ReactNode } from 'react';
import { BRANCHES_FULLY_SET_UP, BRANCHES_TO_FINISH, KEY_LEASE_DATES, PORTFOLIO, TEAM } from '../data/mock';
import { photo } from '../lib/assets';
import { cx, daysUntil, formatDate } from '../lib/format';
import { usePrefersReducedMotion } from '../lib/hooks';
import { useToast } from './Toast';
import { Avatar, Icon, Skeleton, StatusChip } from './ui';

function SideCard({ title, icon, count, footer, children, loading, rows = 3 }: { title: string; icon: IconSvgElement; count: number; footer: ReactNode; children: ReactNode; loading: boolean; rows?: number }) {
  return (
    <section className="card side" aria-labelledby={`h-${title}`}>
      <div className="side__head">
        <span className="icon-circle icon-circle--inset"><Icon icon={icon} size={18} /></span>
        <h2 id={`h-${title}`} className="t-panel">{title}</h2>
        <span className="count">{loading ? '–' : count}</span>
        <a href="#" className="link side__all">View all</a>
      </div>
      <div className="side__list">
        {loading ? Array.from({ length: rows }).map((_, i) => (
          <div className="item item--skeleton" key={i}><Skeleton w={44} h={44} r={12} /><span className="stack grow"><Skeleton w="60%" h={14} /><Skeleton w="85%" h={10} /></span></div>
        )) : children}
      </div>
      <div className="side__foot">{footer}</div>
    </section>
  );
}

function Steps({ done, total, delay }: { done: number; total: number; delay: number }) {
  const reduced = usePrefersReducedMotion();
  const [grown, setGrown] = useState(reduced);
  useEffect(() => { const t = setTimeout(() => setGrown(true), 60 + delay); return () => clearTimeout(t); }, [delay]);
  return (
    <span className="steps" role="img" aria-label={`${done} of ${total} setup steps done`}>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className="steps__track"><span className={cx('steps__fill', i < done && 'is-done')} style={{ transform: `scaleX(${grown && i < done ? 1 : 0})`, transitionDelay: `${delay + i * 90}ms` }} /></span>
      ))}
    </span>
  );
}

export function BranchesToFinish({ loading }: { loading: boolean }) {
  const toast = useToast();
  return (
    <SideCard title="Branches to finish" icon={Store01Icon} count={BRANCHES_TO_FINISH.length} loading={loading}
      footer={<><span className="t-body muted">{BRANCHES_FULLY_SET_UP} of {PORTFOLIO.branches} branches fully set up</span><a href="#" className="link link--arrow">Continue setup <Icon icon={ArrowRight02Icon} size={16} /></a></>}>
      {BRANCHES_TO_FINISH.slice(0, 3).map((b, i) => (
        <button key={b.name} className="item" onClick={() => toast.show(<>Next step for <b>{b.name}</b>: {b.next.toLowerCase()}.</>)}>
          <BranchPhoto name={b.photo} />
          <span className="stack grow">
            <span className="row-between"><span className="t-button truncate">{b.name}</span><span className="t-small-strong muted nowrap">{b.stepsDone} of {b.stepsTotal}</span></span>
            <Steps done={b.stepsDone} total={b.stepsTotal} delay={i * 120} />
            <span className="t-small muted">{b.city} · Next: {b.next}</span>
          </span>
        </button>
      ))}
    </SideCard>
  );
}

function BranchPhoto({ name }: { name: string }) {
  const src = photo(name);
  return src ? <img className="branch-photo" src={src} alt="" /> : <span className="branch-photo branch-photo--fallback"><Icon icon={Store01Icon} size={20} /></span>;
}

export function KeyLeaseDates({ loading, onOpen }: { loading: boolean; onOpen: (branch: string) => void }) {
  return (
    <SideCard title="Key lease dates" icon={Calendar03Icon} count={KEY_LEASE_DATES.length} loading={loading}
      footer={<><span className="t-body muted">No notice dates missed</span><a href="#leases" className="link link--arrow">Open leases <Icon icon={ArrowRight02Icon} size={16} /></a></>}>
      {KEY_LEASE_DATES.map((d) => {
        const days = daysUntil(d.date);
        return (
          <button key={d.branch} className="item" onClick={() => onOpen(d.branch)}>
            <span className="date-badge"><span className="t-caption-m muted">{formatDate(d.date, { month: 'short' }).toUpperCase()}</span><span className="t-value">{formatDate(d.date, { day: 'numeric' })}</span></span>
            <span className="stack grow"><span className="t-button">{d.kind === 'notice' ? 'Notice deadline' : 'Lease ends'}</span><span className="t-small muted">{d.branch}</span></span>
            <StatusChip tone={days <= 30 ? 'danger' : 'warning'}>{days} days</StatusChip>
          </button>
        );
      })}
    </SideCard>
  );
}

export function Team({ loading }: { loading: boolean }) {
  const toast = useToast();
  const tones = { Member: 'blue', Admin: 'violet', Lawyer: 'green' } as const;
  return (
    <SideCard title="Team" icon={UserGroupIcon} count={TEAM.length} loading={loading} footer={<span className="t-body muted">Nobody else is online right now</span>}>
      {TEAM.map((m) => (
        <button key={m.name} className="item item--member" onClick={() => { navigator.clipboard?.writeText(m.phone).catch(() => {}); toast.show(<>Copied {m.name}’s number <b>{m.phone}</b></>, { tone: 'success' }); }}>
          <Avatar src={photo(m.photo)} initials={m.initials} tone={m.you ? 'peach' : 'violet'} online={m.online} />
          <span className="stack grow"><span className="t-button">{m.name}{m.you && ' (you)'}</span><span className="t-small muted tabular">{m.phone}</span></span>
          <span className={cx('pill', `pill--${tones[m.role]}`)}>{m.role}</span>
        </button>
      ))}
    </SideCard>
  );
}
