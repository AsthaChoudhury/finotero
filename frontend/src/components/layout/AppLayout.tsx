import { Suspense, useEffect, useState, type FC } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { Toast, showToast } from '../shared/Toast';
import { AssistantPanel } from '../shared/AssistantPanel';
import { setAssistantOpener } from '../../lib/assistantBus';
import { exportBookCsv } from '../../lib/exportCsv';
import { meetingAtIso, useBook } from '../../lib/book';
import { useCreateMeeting, useDeleteMeeting } from '../../lib/mutations';
import { dueNowCount } from '../../lib/reminders';
import { useReminders } from '../../lib/useReminders';
import { useAuth } from '../../context/AuthContext';
import { CommandPalette } from '../shared/CommandPalette';
import { MeetingModal } from '../shared/MeetingModal';
import { setMeetingOpener, type MeetingTarget } from '../../lib/meetingBus';
import { setComposeOpener, type ComposeTarget } from '../../lib/composeBus';
import { CustomerComposer } from '../shared/Composers';
import { NewCustomerModal } from '../customers/NewCustomerModal';
import { setNewCustomerOpener } from '../../lib/newCustomerBus';

export const AppLayout: FC = () => {
  const { currentUser, logout } = useAuth();
  const { pathname } = useLocation();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [assistOpen, setAssistOpen] = useState(false);
  const book = useBook();
  const dueCount = dueNowCount(useReminders());
  const createMeeting = useCreateMeeting();
  const deleteMeeting = useDeleteMeeting();

  const [meetingFor, setMeetingFor] = useState<MeetingTarget | null>(null);
  const [composeFor, setComposeFor] = useState<ComposeTarget | null>(null);
  const [newCustomer, setNewCustomer] = useState<string | null>(null);

  useEffect(() => {
    setAssistantOpener(() => setAssistOpen(true));
    setMeetingOpener(setMeetingFor);
    setComposeOpener(setComposeFor);
    setNewCustomerOpener(setNewCustomer);
    return () => { setAssistantOpener(null); setMeetingOpener(null); setComposeOpener(null); setNewCustomerOpener(null); };
  }, []);

  const [railMini, setRailMini] = useState(() => {
    try { return localStorage.getItem('finotero.railMini') === '1'; } catch { return false; }
  });
  const toggleRail = () => setRailMini((m) => !m);
  useEffect(() => {
    try { localStorage.setItem('finotero.railMini', railMini ? '1' : '0'); } catch { }
  }, [railMini]);

  useEffect(() => {
    const syncStuck = () => {
      const topEl = document.querySelector('.main .top');
      if (topEl) topEl.classList.toggle('stuck', window.scrollY > 6);
    };
    syncStuck();
    window.addEventListener('scroll', syncStuck, { passive: true });
    return () => window.removeEventListener('scroll', syncStuck);
  }, [pathname]);

  useEffect(() => {
    const getVisibleOverlays = () =>
      Array.from(document.querySelectorAll<HTMLElement>('.modal, .assist, .slide, [role="dialog"]')).filter((el) => {
        if (el.id === 'fxMoreSheet') return false;
        const style = getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden';
      });

    const getTopOverlay = (): HTMLElement | null => {
      const overlays = getVisibleOverlays();
      if (!overlays.length) return null;
      let top = overlays[0];
      let topZ = Number.parseInt(getComputedStyle(top).zIndex, 10) || 0;
      for (let idx = 1; idx < overlays.length; idx++) {
        const el = overlays[idx];
        const z = Number.parseInt(getComputedStyle(el).zIndex, 10) || 0;
        if (z >= topZ) {
          top = el;
          topZ = z;
        }
      }
      const active = document.activeElement;
      if (active instanceof HTMLElement) {
        const focused = overlays.find((el) => el.contains(active));
        if (focused) {
          const focusedZ = Number.parseInt(getComputedStyle(focused).zIndex, 10) || 0;
          if (focusedZ >= topZ || (cmdOpen && !focused.closest('.main') && !focused.classList.contains('assist'))) {
            return focused;
          }
        }
      }
      return top;
    };

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setRailMini((m) => !m);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setAssistOpen((o) => !o);
        return;
      }
      if (e.key === 'Escape') {
        if (e.defaultPrevented || target?.classList?.contains('qin') || document.getElementById('fxMore')) return;
        const topOverlay = getTopOverlay();
        if (topOverlay?.closest('.main')) return;
        if (cmdOpen && (!assistOpen || !topOverlay?.classList.contains('assist'))) {
          setCmdOpen(false);
          return;
        }
        if (assistOpen && topOverlay?.classList.contains('assist')) {
          setAssistOpen(false);
          return;
        }
        if (meetingFor) { setMeetingFor(null); return; }
        if (newCustomer !== null) { setNewCustomer(null); return; }
        if (composeFor) { setComposeFor(null); return; }
        if (cmdOpen) { setCmdOpen(false); return; }
        if (assistOpen) { setAssistOpen(false); return; }
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const hasOpenOverlay =
        cmdOpen ||
        assistOpen ||
        meetingFor !== null ||
        composeFor !== null ||
        newCustomer !== null ||
        !!document.getElementById('fxMore') ||
        getVisibleOverlays().length > 0;
      if (hasOpenOverlay) return;

      if (e.key === '/') {
        const search = document.querySelector<HTMLInputElement>('#q, .top input[type="search"]');
        if (search) {
          e.preventDefault();
          search.focus();
        }
        return;
      }
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNewCustomer('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cmdOpen, assistOpen, meetingFor, composeFor, newCustomer]);

  const handleExport = () => {
    if (!book.ready) { showToast('Still loading your book — try again in a moment'); return; }
    const n = exportBookCsv(book.companies, book.deals, book.applications, book.lenders, book.disbursements, book.docsByCompany);
    showToast(`Exported ${n} row${n === 1 ? '' : 's'} to CSV`);
  };

  return (
    <div className="shell">
      <Sidebar isAdmin={currentUser?.role === 'ADMIN'} userName={currentUser?.fullName} dueCount={dueCount} onExport={handleExport} onLogout={logout}
        collapsed={railMini} onToggle={toggleRail}
      />
      <main className="main">
        <Suspense fallback={<div className="empty" style={{ padding: 40, textAlign: 'center' }}>Loading…</div>}>
          <Outlet />
        </Suspense>
      </main>
      <Toast />
      <CommandPalette
        open={cmdOpen} onClose={() => setCmdOpen(false)}
        companies={book.companies} deals={book.deals} applications={book.applications} lenders={book.lenders}
      />
      <AssistantPanel
        open={assistOpen}
        onClose={() => setAssistOpen(false)}
        companies={book.companies}
        deals={book.deals}
        applications={book.applications}
        lenders={book.lenders}
        disbursements={book.disbursements}
        meetings={book.meetings}
        docsByCompany={book.docsByCompany}
        onAddMeeting={(m, who) => {
          const deal = who.type === 'cust'
            ? book.deals.filter((d) => d.companyId === who.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
            : undefined;
          const lender = who.type === 'lender' ? book.lenders.find((l) => l.name === who.id) : undefined;
          createMeeting.mutate({
            title: m.title, kind: m.kind, meetingAt: meetingAtIso(m.date, m.time), note: m.note || null,
            link: m.link ?? null, dealId: deal?.id ?? null, lenderId: lender?.id ?? null,
          });
        }}
        onDeleteMeeting={(id) => deleteMeeting.mutate(id)}
        onEditMeeting={(id) => setMeetingFor({ id })}
      />
      {composeFor && (
        <CustomerComposer
          key={JSON.stringify(composeFor)} companyId={composeFor.companyId} kind={composeFor.kind} channel={composeFor.channel}
          onClose={() => setComposeFor(null)}
        />
      )}
      {newCustomer !== null && <NewCustomerModal initialName={newCustomer} onClose={() => setNewCustomer(null)} />}
      {meetingFor && <MeetingModal key={JSON.stringify(meetingFor)} target={meetingFor} onClose={() => setMeetingFor(null)} />}
    </div>
  );
};

export default AppLayout;