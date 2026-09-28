import { useEffect, useState, type FC } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { Toast, showToast } from '../shared/Toast';
import { AssistantPanel } from '../shared/AssistantPanel';
import { setAssistantOpener } from '../../lib/assistantBus';
import { exportBookCsv } from '../../lib/exportCsv';
import { mockCompanies, mockDeals, mockApplications, mockLenders, mockDisbursements, mockCompanyDocs, mockMeetings } from '../../data/mockData';
import type { Meeting } from '../../lib/assistantParsing';
import { useAuth } from '../../context/AuthContext';
import { CommandPalette } from '../shared/CommandPalette';

// Matches the HTML's <div class="shell"><nav class="rail">...<main class="main">
//   ...</main></div>. No shared TopBar — each page owns its own ".top" block
// (renderTop() rebuilds #top per-view in the HTML), see Home.tsx/Customer.tsx.
export const AppLayout: FC = () => {
  const { currentUser, logout } = useAuth();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [assistOpen, setAssistOpen] = useState(false);
  // TODO: Home.tsx's schedule panel reads the static mockMeetings snapshot
  // separately (mockHomeSummary is computed once at module load) — a
  // meeting added here won't yet show there. Same "no shared store"
  // limitation as Deals/Customers; needs one real data layer.
  const [meetings, setMeetings] = useState<Meeting[]>(mockMeetings.map((m) => ({ ...m, kind: 'meeting' as const })));

  useEffect(() => {
    setAssistantOpener(() => setAssistOpen(true));
    return () => setAssistantOpener(null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setAssistOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleExport = () => {
    // TODO: use real shared/live data once the backend exists, not the mock set.
    const n = exportBookCsv(mockCompanies, mockDeals, mockApplications, mockLenders, mockDisbursements, mockCompanyDocs);
    showToast(`Exported ${n} row${n === 1 ? '' : 's'} to CSV`);
  };

  return (
    <div className="shell">
      <Sidebar isAdmin={currentUser?.role === 'ADMIN'} userName={currentUser?.fullName} onExport={handleExport} onLogout={logout} />
      <main className="main">
        <Outlet />
      </main>
      <Toast />
      <CommandPalette
        open={cmdOpen} onClose={() => setCmdOpen(false)}
        companies={mockCompanies} deals={mockDeals} applications={mockApplications} lenders={mockLenders}
      />
      <AssistantPanel
        open={assistOpen}
        onClose={() => setAssistOpen(false)}
        companies={mockCompanies}
        deals={mockDeals}
        applications={mockApplications}
        lenders={mockLenders}
        disbursements={mockDisbursements}
        meetings={meetings}
        docsByCompany={mockCompanyDocs}
        onAddMeeting={(m) => setMeetings((prev) => [m, ...prev])}
        onDeleteMeeting={(id) => setMeetings((prev) => prev.filter((m) => m.id !== id))}
      />
    </div>
  );
};

export default AppLayout;