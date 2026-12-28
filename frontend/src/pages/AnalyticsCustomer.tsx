import { useCallback, useMemo, useState, type FC } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { CreditNotePanel } from '../components/analytics/CreditNotePanel';
import { CreditReportPanel, type SavedReport } from '../components/analytics/CreditReportPanel';
import { FundingGap } from '../components/analytics/FundingGap';
import { KeyNumbers, SignalList } from '../components/analytics/KeyNumbers';
import { RatioTable } from '../components/analytics/RatioTable';
import { DebtPanel } from '../components/customers/record/DebtPanel';
import { PdfWindow } from '../components/customers/record/PdfWindow';
import { RecordTabs } from '../components/customers/record/RecordTabs';
import { CommonActions } from '../components/shared/CommonActions';
import { IconDownload } from '../components/icons/icon';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import { businessType } from '../lib/businessTypes';
import { creditNoteDoc, snapshotDoc, type DocFacts } from '../lib/creditDocs';
import { signals, whatMatters, type CreditFile } from '../lib/creditRead';
import { localIsoDate } from '../lib/date';
import { openAsk, total } from '../lib/debt';
import { isDiag } from '../lib/diagnostic';
import { buildFinancials } from '../lib/financials';
import { pdfName } from '../lib/pdfPages';
import { FACTS } from '../lib/pitch';
import {
  disbursedByApp, disbursedOf, docProgress, useApplications, useChecklistItems, useCompany, useCompanyDocuments, useCompanyFacilities, useCreditAnalyses,
  useDeals, useDisbursements, useFinancialYears, useLenders, usePitch, useProducts,
} from '../lib/queries';
import { CREDIT_TABS, creditTab, type CreditTab } from '../lib/recordTabs';
import { ENTITY_TYPE_LABELS } from '../types/company';
import { fmtA, isSettled } from '../types/pipeline';

/** Facts typed under Highlights that belong in a credit note. */
const NOTE_FACTS = ['promoters', 'customers', 'concentration', 'orderbook', 'scale', 'equity'];

/** One customer, read the way a credit officer would. Everything here is worked out from what is saved on the customer page. */
export const AnalyticsCustomer: FC = () => {
  const { id = '' } = useParams();
  const { currentUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = creditTab(params.get('tab'));
  const selectTab = (next: CreditTab) => setParams(next === 'key' ? {} : { tab: next });
  const [printing, setPrinting] = useState<'snapshot' | 'note' | null>(null);
  const closePrint = useCallback(() => setPrinting(null), []);
  // The page header wraps on narrow screens, so the tab bar sticks under its measured height.
  const [topH, setTopH] = useState(0);
  const topRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(() => setTopH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const companyQ = useCompany(id);
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const productsQ = useProducts();
  const lendersQ = useLenders();
  const disbQ = useDisbursements();
  const checklistQ = useChecklistItems();
  const docsQ = useCompanyDocuments(id);
  const loansQ = useCompanyFacilities(id);
  const yearsQ = useFinancialYears(id);
  const analysesQ = useCreditAnalyses();
  const pitchQ = usePitch(id);

  const company = companyQ.data;
  const type = businessType(company?.businessType);
  const emi = useMemo(() => total(loansQ.data ?? [], 'emi'), [loansQ.data]);
  const fin = useMemo(
    () => (company && yearsQ.data?.length ? buildFinancials(yearsQ.data, businessType(company.businessType), company.entityType, emi ?? 0) : undefined),
    [company, yearsQ.data, emi],
  );

  const queries = [companyQ, dealsQ, appsQ, productsQ, lendersQ, disbQ, checklistQ, docsQ, loansQ, yearsQ, analysesQ, pitchQ];
  const notFound = axios.isAxiosError(companyQ.error) && companyQ.error.response?.status === 404;
  const failed = queries.find((q) => q.isError && !q.data);
  if (notFound || failed || !company || queries.some((q) => q.isPending)) {
    return (
      <>
        <div className="top"><div><h1>Analytics</h1></div></div>
        <div className="body">
          {notFound ? <div className="empty">Customer not found.</div> : failed ? (
            <div className="empty" style={{ color: 'var(--red)' }}>
              Couldn't load this customer: {errorMessage(failed.error)}{' '}
              <button type="button" className="btn gh" onClick={() => queries.forEach((q) => q.isError && q.refetch())}>Retry</button>
            </div>
          ) : <div className="empty">Loading…</div>}
        </div>
      </>
    );
  }

  const deals = (dealsQ.data ?? []).filter((d) => d.companyId === id);
  const apps = (appsQ.data ?? []).filter((a) => deals.some((d) => d.id === a.dealId));
  const productName = (pid: string | null) => productsQ.data?.find((p) => p.id === pid)?.name ?? '';
  const live = apps.filter((a) => !isSettled(a.status));
  // The products of the deals the ask is added up from.
  const asking = deals.filter((d) => openAsk([d], apps) != null);
  const byApp = disbursedByApp(disbQ.data);
  const disbursed = apps.reduce((s, a) => s + disbursedOf(a, byApp), 0);
  const docs = docProgress(company.entityType, checklistQ.data ?? [], docsQ.data ?? [], apps);
  const loans = loansQ.data ?? [];
  const mine = (analysesQ.data ?? []).filter((a) => a.companyId === id);
  const reports = mine.filter((a) => !isDiag(a)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) as SavedReport[];
  const diagnostic = mine.find(isDiag);
  const isAdmin = currentUser?.role === 'ADMIN';

  const file: CreditFile = {
    type, fin, loans,
    ask: { amount: openAsk(deals, apps), products: [...new Set(asking.map((d) => productName(d.productId)).filter(Boolean))] },
    files: { sanctioned: apps.reduce((s, a) => s + (a.sanctionedAmount || 0), 0), declined: apps.filter((a) => a.status === 'rejected').length },
    pendingDocs: [...docs.pending, ...docs.query], report: reports[0]?.parsedData,
  };
  const today = localIsoDate();
  const facts = pitchQ.data?.highlights.facts ?? {};
  const info: DocFacts = {
    company: company.name, entity: ENTITY_TYPE_LABELS[company.entityType], type, today, author: currentUser?.fullName ?? '',
    facts: FACTS.flatMap(([key, label]) => (NOTE_FACTS.includes(key) && facts[key]?.text ? [[label, facts[key].text] as [string, string]] : [])),
  };
  const signed = deals.filter((d) => d.mandateStatus === 'signed').length;
  const matters = whatMatters(file);
  const dealLabel = (a: { dealId: string }) => {
    const deal = deals.length > 1 ? deals.find((d) => d.id === a.dealId) : undefined;
    if (!deal) return undefined;
    const product = productName(deal.productId) || 'Deal';
    return deal.amountRequested ? `${product} · ₹${fmtA(deal.amountRequested)} Cr` : product;
  };
  const noFigures = (
    <div className="panel"><div className="empty">
      {fin ? 'Only projections are on file. Add an actual year' : 'No yearly figures on file. Add them'} under <Link className="lnk" to={`/customers/${id}?tab=financials`}>Financials</Link> on the customer page.
    </div></div>
  );

  return (
    <>
      <div className="top" ref={topRef}>
        <div><h1>{company.name}</h1><div className="subT">Analytics{type.id && ` · ${type.name}`}</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}><CommonActions /></div>
      </div>
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="recTools">
            <Link className="btn gh" to="/analytics?tab=customers">‹ All customers</Link>
            <span className="recEnd">
              <button type="button" className="btn pri" onClick={() => setPrinting('snapshot')}><IconDownload />Export snapshot</button>
              <Link className="btn" to={`/customers/${id}`}>Open customer</Link>
            </span>
          </div>

          {matters.length > 0 && (
            <div className="panel">
              <h3>What matters on this file</h3>
              <div className="lendGlance">
                {matters.map((m) => <div key={m.label}><span>{m.label}</span><b className={m.tone ? `tone-${m.tone}` : undefined}>{m.value}</b><em>{m.note}</em></div>)}
              </div>
            </div>
          )}

          <RecordTabs tabs={CREDIT_TABS} current={tab} top={topH} onSelect={selectTab} counts={{ debt: loans.length, report: reports.length }} />
          <div id="rec-tabpanel" role="tabpanel" aria-labelledby={`rec-tab-${tab}`} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {tab === 'key' && (fin?.latest ? <KeyNumbers file={file} fin={fin} live={live.length} lenderFiles={apps.length} disbursed={disbursed} /> : noFigures)}
            {tab === 'ratios' && (fin?.latest ? (
              <>
                <div className="panel"><h3>Ratio sheet</h3><RatioTable fin={fin} type={type} /></div>
                {signals(fin, type.family).length > 0 && <div className="panel"><h3>What a lender will ask about</h3><SignalList list={signals(fin, type.family)} /></div>}
              </>
            ) : noFigures)}
            {tab === 'debt' && (
              <DebtPanel
                key={id} company={company} deals={deals} applications={apps} lenders={lendersQ.data ?? []} disbByApp={byApp} dealLabel={dealLabel}
                canEdit={isAdmin || deals.some((d) => d.assignedToId === currentUser?.id)} fin={fin}
              />
            )}
            {tab === 'report' && <CreditReportPanel file={file} reports={reports} />}
            {tab === 'gap' && <FundingGap file={file} companyId={id} savedId={diagnostic?.id} />}
            {tab === 'note' && <CreditNotePanel file={file} info={info} onPdf={() => setPrinting('note')} />}
          </div>

          {printing === 'snapshot' && (
            <PdfWindow
              title={`Credit snapshot · ${company.name}`} fileName={pdfName(company.name, 'credit snapshot', today)} onClose={closePrint}
              doc={snapshotDoc({
                file, info, reportDate: reports[0] && localIsoDate(new Date(reports[0].createdAt)),
                deal: {
                  live: [...new Set(live.flatMap((a) => a.lenderName ?? []))], sanctioned: file.files.sanctioned, disbursed,
                  mandate: !deals.length ? 'no deal yet' : deals.length > 1 ? `${signed} of ${deals.length} signed` : signed ? 'signed' : deals[0].mandateStatus === 'sent' ? 'sent, not signed' : 'not signed yet',
                },
              })}
            >
              <h4>For Finotero only</h4>
              <p>Key numbers, trend, bank finance, cross-checks and deal status in one PDF. It names the lenders working on the file, so do not send it to a lender.</p>
            </PdfWindow>
          )}
          {printing === 'note' && (
            <PdfWindow title={`Credit note · ${company.name}`} fileName={pdfName(company.name, 'credit note', today)} doc={creditNoteDoc({ file, info })} onClose={closePrint}>
              <h4>Draft credit note</h4>
              <p>Worked out from what is on file. It does not name other lenders. Check it before it goes out.</p>
            </PdfWindow>
          )}
        </div>
      </div>
    </>
  );
};

export default AnalyticsCustomer;
