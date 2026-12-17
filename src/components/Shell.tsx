import {
  Analytics01Icon, Building03Icon, ChartIncreaseIcon, ContractsIcon, DatabaseIcon, File02Icon, HeadsetIcon, HelpCircleIcon, Home01Icon,
  Invoice03Icon, Logout01Icon, MapsIcon, Notification01Icon, Search01Icon, Settings01Icon, SidebarLeftIcon, SidebarRightIcon, SparklesIcon,
  Store01Icon, UserCircleIcon, UserGroupIcon, Add01Icon, Menu01Icon, Cancel01Icon,
} from '../icons';
import type { IconSvgElement } from '@hugeicons/react';
import logo from '../assets/atlaspro-logo.svg';
import { NOTIFICATIONS, type Notice } from '../data/mock';
import { photo } from '../lib/assets';
import { cx } from '../lib/format';
import { Avatar, Dropdown, Icon, IconButton, Tooltip } from './ui';
import { useToast } from './Toast';
import { useState } from 'react';

/* ---------------- Top bar ---------------- */
export function TopBar({ readings, onOpenPalette, onOpenAi, onOpenMenu }: { readings: number; onOpenPalette: () => void; onOpenAi: () => void; onOpenMenu: () => void }) {
  const toast = useToast();
  const [notices, setNotices] = useState<Notice[]>(NOTIFICATIONS);
  const unread = notices.filter((n) => n.unread).length;
  return (
    <header className="topbar">
      <IconButton icon={Menu01Icon} label="Open menu" className="topbar__menu" variant="surface" size={44} onClick={onOpenMenu} tooltip={false} />
      <a href="#" className="topbar__logo" aria-label="Atlaspro home"><img src={logo} alt="Atlaspro" width={162} height={36} /></a>

      <Dropdown label="Switch workspace" width={260}
        items={[{ id: 'yc', label: 'Your Company', hint: '10 branches', selected: true }, { id: 'new', label: 'Create workspace', icon: Add01Icon }]}
        onSelect={(id) => id === 'new' && toast.show('Creating workspaces isn’t part of this prototype.')}
        trigger={(p) => (
          <button ref={p.ref} aria-expanded={p['aria-expanded']} aria-haspopup="menu" onClick={p.toggle} className={cx('pillbox', 'workspace', p.open && 'is-open')}>
            <span className="workspace__logo"><Icon icon={Building03Icon} size={20} /></span>
            <span className="t-button">Your Company</span>
            <ChevronSpin open={p.open} />
          </button>
        )} />

      <button className="pillbox search-trigger" onClick={onOpenPalette} aria-label="Search branches, leases, landlords (Command K)">
        <Icon icon={Search01Icon} size={20} />
        <span className="search-trigger__text">Search branches, leases, landlords…</span>
        <kbd className="kbd">⌘K</kbd>
      </button>

      <div className="pillbox utilities">
        <Dropdown label="Help" align="right" width={240}
          items={[{ id: 'docs', label: 'Help center' }, { id: 'shortcuts', label: 'Keyboard shortcuts', hint: '⌘K · ⌘J' }, { id: 'contact', label: 'Contact support' }]}
          onSelect={(id) => toast.show(id === 'shortcuts' ? '⌘K opens search · ⌘J asks Atlaspro AI' : 'Opening help…')}
          trigger={(p) => <IconButton icon={HelpCircleIcon} label="Help" ref={p.ref} aria-expanded={p['aria-expanded']} aria-haspopup="menu" onClick={p.toggle} className={cx(p.open && 'is-open')} />} />

        <Dropdown label="Notifications" align="right" width={360}
          header={
            <div className="menu__header">
              <span className="t-tile">Notifications</span>
              <button className="link" disabled={!unread} onClick={() => setNotices((n) => n.map((x) => ({ ...x, unread: false })))}>Mark all as read</button>
            </div>}
          trigger={(p) => <IconButton icon={Notification01Icon} label={unread ? `Notifications, ${unread} unread` : 'Notifications'} badge={unread} ref={p.ref} aria-expanded={p['aria-expanded']} aria-haspopup="menu" onClick={p.toggle} className={cx(p.open && 'is-open')} />}>
          <div className="notice-list">
            {notices.map((n) => (
              <button key={n.id} role="menuitem" tabIndex={-1} className={cx('notice', n.unread && 'is-unread')}
                onClick={() => setNotices((all) => all.map((x) => (x.id === n.id ? { ...x, unread: false } : x)))}>
                <span className={cx('notice__dot', `notice__dot--${n.tone}`)} aria-hidden="true" />
                <span className="notice__text"><span className="t-body-m">{n.title}</span><span className="t-small muted">{n.body}</span></span>
                <span className="t-caption muted notice__when">{n.when}</span>
              </button>
            ))}
          </div>
        </Dropdown>

        <Tooltip text={`${readings} of 120 AI readings left this month`} side="bottom">
          <button className="ai-readings" onClick={onOpenAi} aria-label={`Ask Atlaspro AI, ${readings} of 120 readings left`}>
            <Icon icon={SparklesIcon} size={18} className="accent" /><span className="t-body-m tabular">{readings}/120</span>
          </button>
        </Tooltip>
      </div>

      <Dropdown label="Account" align="right" width={240}
        items={[{ id: 'profile', label: 'Profile', icon: UserCircleIcon }, { id: 'settings', label: 'Settings', icon: Settings01Icon }, { id: 'out', label: 'Sign out', icon: Logout01Icon, danger: true }]}
        onSelect={(id) => toast.show(id === 'out' ? 'Signing out is disabled in this prototype.' : `Opening ${id}…`)}
        trigger={(p) => (
          <button ref={p.ref} aria-expanded={p['aria-expanded']} aria-haspopup="menu" onClick={p.toggle} className={cx('pillbox', 'user', p.open && 'is-open')}>
            <Avatar src={photo('user')} initials="DA" tone="peach" />
            <span className="user__text"><span className="t-button">Designer Account</span><span className="t-small muted">Editor</span></span>
            <ChevronSpin open={p.open} />
          </button>
        )} />
    </header>
  );
}

function ChevronSpin({ open }: { open: boolean }) {
  return <svg className={cx('chev', open && 'is-open')} width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 9s-4.42 6-6 6-6-6-6-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

/* ---------------- Sidebar ---------------- */
interface NavDef { id: string; label: string; icon: IconSvgElement; disabled?: string; badge?: string }
const NAV: (NavDef | string)[] = [
  { id: 'home', label: 'Home', icon: Home01Icon },
  'Portfolio',
  { id: 'branches', label: 'Branches', icon: Store01Icon },
  { id: 'leases', label: 'Leases', icon: ContractsIcon },
  { id: 'expansion', label: 'Expansion', icon: ChartIncreaseIcon },
  { id: 'map', label: 'Map', icon: MapsIcon },
  'Finance',
  { id: 'payments', label: 'Payments', icon: Invoice03Icon },
  { id: 'analytics', label: 'Analytics', icon: Analytics01Icon },
  { id: 'reports', label: 'Reports', icon: File02Icon },
  'Operations',
  { id: 'team', label: 'Team', icon: UserGroupIcon },
  { id: 'notifications', label: 'Notifications', icon: Notification01Icon, badge: 'Disabled', disabled: 'Turn notifications on in Settings' },
  { id: 'backups', label: 'Backups', icon: DatabaseIcon },
];

export function Sidebar({ collapsed, onToggle, active, onNavigate, onAsk, mobileOpen = false, onCloseMobile }: { collapsed: boolean; onToggle: () => void; active: string; onNavigate: (id: string) => void; onAsk: (q?: string) => void; mobileOpen?: boolean; onCloseMobile?: () => void }) {
  const item = (n: NavDef) => {
    const btn = (
      <button key={n.id} className={cx('nav', active === n.id && 'is-active', n.disabled && 'is-disabled')}
        aria-current={active === n.id ? 'page' : undefined} aria-disabled={n.disabled ? true : undefined}
        onClick={() => !n.disabled && onNavigate(n.id)}>
        <Icon icon={n.icon} size={20} />
        <span className="nav__label">{n.label}</span>
        {n.badge && <span className="nav__badge">{n.badge}</span>}
      </button>
    );
    return collapsed || n.disabled ? <Tooltip key={n.id} side="right" text={n.disabled ?? n.label}>{btn}</Tooltip> : btn;
  };
  return (
    <>
    <div className={cx('sidebar-scrim', mobileOpen && 'is-open')} onClick={onCloseMobile} aria-hidden="true" />
    <nav className={cx('sidebar', collapsed && 'is-collapsed', mobileOpen && 'is-mobile-open')} aria-label="Main">
      <div className="sidebar__mobile-head">
        <img src={logo} alt="Atlaspro" width={126} height={28} />
        <IconButton icon={Cancel01Icon} label="Close menu" variant="surface" size={40} iconSize={18} onClick={onCloseMobile} tooltip={false} />
      </div>
      <div className="sidebar__nav">
        {NAV.map((n, i) => (typeof n === 'string' ? <div key={n} className="nav-section">{n}</div>
          : i === 0 ? (
            <div key={n.id} className="sidebar__home">
              {item(n)}
              <Tooltip side="right" text={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
                <button className="sidebar__toggle" onClick={onToggle} aria-expanded={!collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
                  <Icon icon={collapsed ? SidebarRightIcon : SidebarLeftIcon} size={20} />
                </button>
              </Tooltip>
            </div>
          ) : item(n)))}
      </div>
      <div className="sidebar__spacer" />
      {collapsed ? (
        <Tooltip side="right" text="Ask a question (⌘J)">
          <button className="ask ask--mini" onClick={() => onAsk()} aria-label="Ask a question"><span className="orb"><Icon icon={SparklesIcon} size={16} /></span></button>
        </Tooltip>
      ) : (
        <div className="ask">
          <button className="ask__head" onClick={() => onAsk()}>
            <span className="orb"><Icon icon={SparklesIcon} size={16} /></span>
            <span className="t-button">Ask a question</span>
            <kbd className="kbd kbd--inset">⌘J</kbd>
          </button>
          <div className="ask__suggestions">
            {['Lease ends and notice dates', 'Payments due and overdue', 'Any other question'].map((q) => (
            <button key={q} className="ask__suggestion" onClick={() => onAsk(q === 'Any other question' ? undefined : q)}>
              <span className="dot" aria-hidden="true" /><span className="t-small">{q}</span>
            </button>
          ))}
          </div>
        </div>
      )}
      <div className="sidebar__foot">
        {item({ id: 'help', label: 'Help & support', icon: HeadsetIcon })}
      </div>
    </nav>
    </>
  );
}
