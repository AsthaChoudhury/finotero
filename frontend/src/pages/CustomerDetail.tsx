import { useCallback,useMemo,useState,type FC } from 'react';
import { useNavigate,useParams,useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { ENTITY_TYPE_LABELS,type EntityType } from '../types/company';
import { EditableCell } from '../components/customers/Editablecell';
import { DocChips } from '../components/shared/DocChips';
import type { DocRecord } from '../types/documents';
import {
IconWhatsapp,IconMail
} from '../components/icons/icon';
import { CommonActions } from '../components/shared/CommonActions';
import { ReadNewFiles } from '../components/shared/ReadNewFiles';
import { NewDealModal } from '../components/customers/NewDealModal';
import { CustomerComposer } from '../components/shared/Composers';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import {
disbursedByApp,disbursedOf,useApplications,useCommunications,useSettings,useChecklistItems,useCompany,useCompanyDocuments,useCompanyFacilities,useCompanyNotes,useDeals,useDisbursements,useFinancialYears,useLenders,usePitch,useProducts,useUsers,type ApiDeal,docProgress
} from '../lib/queries';
import { useDeleteCompany,useSetCompanyDocumentStatus,useUpdateCompany,strOrNull } from '../lib/mutations';
import { businessType } from '../lib/businessTypes';
import { total } from '../lib/debt';
import { buildFinancials } from '../lib/financials';
import { RECORD_TABS,recordTab,type RecordTab } from '../lib/recordTabs';
import { fmtA,isParked } from '../types/pipeline';
import { formerLine } from '../lib/companyNames';
import { dealLine } from '../lib/customerHeader';
import { dealRemarks,headerPins } from '../lib/notes';
import { allItems,chosen,figureItems } from '../lib/pitch';
import { StarButton } from '../components/customers/StarButton';
import { ChartsPanel } from '../components/customers/record/ChartsPanel';
import { CompanyNames } from '../components/customers/record/CompanyNames';
import { CreditProfileRows } from '../components/customers/record/CreditProfileRows';
import { CustomerHeader } from '../components/customers/record/CustomerHeader';
import { CustomerToolbar } from '../components/customers/record/CustomerToolbar';
import { DealDetailsPanel } from '../components/customers/record/DealDetailsPanel';
import { DebtPanel } from '../components/customers/record/DebtPanel';
import { DealPanel } from '../components/customers/record/DealPanel';
import { FinancialsPanel } from '../components/customers/record/FinancialsPanel';
import { HistoryPanel } from '../components/customers/record/HistoryPanel';
import { HighlightsPanel } from '../components/customers/record/HighlightsPanel';
import { InternalNoteWindow } from '../components/customers/record/InternalNoteWindow';
import { KeyDataPanel } from '../components/customers/record/KeyDataPanel';
import { LenderLens } from '../components/customers/record/LenderLens';
import { LendersGlance } from '../components/customers/record/LendersGlance';
import { LendersPanel } from '../components/customers/record/LendersPanel';
import { MatchPanel } from '../components/customers/record/MatchPanel';
import { ProspectsList } from '../components/customers/record/ProspectsList';
import { OnePagerWindow } from '../components/customers/record/OnePagerWindow';
import { NotesPanel } from '../components/customers/record/NotesPanel';
import { RecordTabs } from '../components/customers/record/RecordTabs';
import { WhereItStands } from '../components/customers/record/WhereItStands';
import { useStars } from '../lib/useStars';

const DAY = 86400000;
const plural = (n: number, noun: string) => (n ? `${n} ${noun}${n === 1 ? '' : 's'}` : '');

export const CustomerDetail: FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const [params, setParams] = useSearchParams();
  const tab = recordTab(params.get('tab'));
  const selectTab = (next: RecordTab) => {
    if (next === tab) return;
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (next === 'overview') p.delete('tab'); else p.set('tab', next);
      return p;
    });
  };
  // The page header wraps on narrow screens, so the tab bar sticks under its measured height.
  const [topH, setTopH] = useState(0);
  const topRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(() => setTopH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { stars, ready: starsReady, toggle: toggleStar } = useStars();
  const companyQ = useCompany(id);
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const lendersQ = useLenders();
  const productsQ = useProducts();
  const checklistQ = useChecklistItems();
  const docsQ = useCompanyDocuments(id);
  const disbQ = useDisbursements();
  const usersQ = useUsers(isAdmin);
  const settingsQ = useSettings();
  const [newDealOpen, setNewDealOpen] = useState(false);
  const [compose, setCompose] = useState<{ kind: 'docs' | 'status' | 'nudge'; channel: 'whatsapp' | 'email' } | null>(null);
  const [nowTs] = useState(() => Date.now());
  const commsQ = useCommunications(id);
  const notesQ = useCompanyNotes(id);
  const facilitiesQ = useCompanyFacilities(id);
  const yearsQ = useFinancialYears(id);
  const pitchQ = usePitch(id);
  const [printing, setPrinting] = useState<{ kind: 'onepager'; fileId?: string } | { kind: 'note' } | null>(null);
  const closePrint = useCallback(() => setPrinting(null), []);
  /** The customer whose notes are open, so moving to another customer closes them. */
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const closeNotes = useCallback(() => setNotesFor(null), []);

  const updateCompany = useUpdateCompany();
  const deleteCompany = useDeleteCompany();
  const setDocStatus = useSetCompanyDocumentStatus();

  const company = companyQ.data;
  const companyDeals = useMemo(() => (dealsQ.data ?? []).filter((d) => d.companyId === id), [dealsQ.data, id]);
  const dealApps = useMemo(() => {
    const apps = appsQ.data ?? [];
    return Object.fromEntries(companyDeals.map((d) => [d.id, apps.filter((a) => a.dealId === d.id)]));
  }, [companyDeals, appsQ.data]);
  const allApps = useMemo(() => companyDeals.flatMap((d) => dealApps[d.id] || []), [companyDeals, dealApps]);

  const emi = useMemo(() => total(facilitiesQ.data ?? [], 'emi'), [facilitiesQ.data]);
  const fin = useMemo(
    () => (company && yearsQ.data ? buildFinancials(yearsQ.data, businessType(company.businessType), company.entityType, emi ?? 0) : undefined),
    [company, yearsQ.data, emi],
  );

  // Until both are on hand the main figures can't be told apart from missing ones, so nothing is offered to choose.
  const figures = useMemo(() => (fin && facilitiesQ.data ? figureItems(fin, facilitiesQ.data) : undefined), [fin, facilitiesQ.data]);
  const highlights = pitchQ.data?.highlights;
  const pick = useMemo(() => (figures && highlights ? chosen(allItems(figures, highlights), highlights) : undefined), [figures, highlights]);

  const docView = useMemo(
    () => (company ? docProgress(company.entityType, checklistQ.data ?? [], docsQ.data ?? [], allApps) : null),
    [company, checklistQ.data, docsQ.data, allApps],
  );
  const need = useMemo(() => docView?.need ?? [], [docView]);
  const records = useMemo(() => {
    const r: Record<string, DocRecord> = {};
    (docsQ.data ?? []).forEach((d) => {
      r[d.docName] = { st: d.status, src: d.source ?? '', link: d.driveFileUrl ?? '', at: d.updatedAt };
    });
    return r;
  }, [docsQ.data]);

  const queries = [companyQ, dealsQ, appsQ, lendersQ, productsQ, checklistQ, docsQ, disbQ];
  const notFound = axios.isAxiosError(companyQ.error) && companyQ.error.response?.status === 404;
  const failed = !notFound ? queries.find((q) => q.isError) : undefined;

  if (notFound) {
    return (
      <>
        <div className="top"><div><h1>Customer</h1></div></div>
        <div className="body"><div className="empty">Company not found.</div></div>
      </>
    );
  }
  if (failed) {
    return (
      <>
        <div className="top"><div><h1>Customer</h1></div></div>
        <div className="body">
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load this customer: {errorMessage(failed.error)}{' '}
            <button className="btn gh" style={{ fontSize: 11 }} onClick={() => queries.forEach((q) => q.isError && q.refetch())}>Retry</button>
          </div>
        </div>
      </>
    );
  }
  if (!company || queries.some((q) => q.isPending)) {
    return (
      <>
        <div className="top"><div><h1>Customer</h1></div></div>
        <div className="body"><div className="empty">Loading customer…</div></div>
      </>
    );
  }

  const docSt = (name: string) => records[name]?.st || 'pending';
  const needNames = need.map((n) => n.docName);
  const pending = needNames.filter((n) => !['received', 'sent', 'query'].includes(docSt(n)));
  const query = needNames.filter((n) => docSt(n) === 'query');

  const onSetDocStatus = (name: string, status: string) => {
    const item = need.find((n) => n.docName === name);
    if (!item) return;
    setDocStatus.mutate({
      companyId: company.id, checklistItemId: item.id, status,
      existing: docsQ.data?.find((d) => d.checklistItemId === item.id),
    });
  };

  const canEditCompany = isAdmin || companyDeals.some((d) => d.assignedToId === currentUser?.id);
  const entityLabel = ENTITY_TYPE_LABELS[company.entityType];
  const totalSanctioned = allApps.reduce((s, a) => s + (a.sanctionedAmount || 0), 0);
  const disbByApp = disbursedByApp(disbQ.data);
  const totalDisbursed = allApps.reduce((s, a) => s + disbursedOf(a, disbByApp), 0);
  const earliestDeal = companyDeals.reduce<ApiDeal | null>((m, d) => (!m || d.createdAt < m.createdAt ? d : m), null);
  const inBook = earliestDeal ? Math.round((nowTs - new Date(earliestDeal.createdAt).getTime()) / DAY) : null;

  const dealLabel = (a: { dealId: string }) => {
    const deal = companyDeals.length > 1 ? companyDeals.find((d) => d.id === a.dealId) : undefined;
    if (!deal) return undefined;
    const product = productsQ.data?.find((p) => p.id === deal.productId)?.name || 'Deal';
    return deal.amountRequested ? `${product} · ₹${fmtA(deal.amountRequested)} Cr` : product;
  };

  const onDelete = () => {
    const what = [plural(companyDeals.length, 'deal'), plural(allApps.length, 'lender file')].filter(Boolean).join(' and ');
    if (window.confirm(`Delete ${company.name}${what ? ` along with ${what}` : ''}? This can't be undone from the app.`)) {
      navigate('/customers');
      deleteCompany.mutate(company.id);
    }
  };

  return (
    <>
      <div className="top" ref={topRef}>
        <div><h1>{company.name}</h1>{inBook != null && <div className="subT">in book {inBook}d</div>}</div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <CustomerHeader
            name={company.name} entityLabel={entityLabel} former={formerLine(company)} users={usersQ.data}
            star={(
              <StarButton
                big name={company.name} on={stars.includes(company.id)} disabled={!starsReady}
                onToggle={() => toggleStar(company.id)}
              />
            )}
            pins={headerPins(notesQ.data)} onOpenNotes={() => setNotesFor(company.id)}
            assignDeal={isAdmin && companyDeals.length === 1 ? companyDeals[0] : null}
            line={dealLine({
              deals: companyDeals, applications: allApps, sanctioned: totalSanctioned, disbursed: totalDisbursed,
              productName: (pid) => productsQ.data?.find((p) => p.id === pid)?.name ?? '',
              docs: { inHand: docView?.inHand.length ?? 0, need: need.length },
            })}
          >
            <CustomerToolbar
              company={company} deals={companyDeals} dealApps={dealApps} lenders={lendersQ.data ?? []} products={productsQ.data ?? []}
              isAdmin={isAdmin} currentUserId={currentUser?.id} deleting={deleteCompany.isPending}
              noteCount={notesQ.data?.length} onNotes={() => setNotesFor(company.id)}
              onOnePager={() => setPrinting({ kind: 'onepager' })} onInternalNote={() => setPrinting({ kind: 'note' })}
              onMessage={(channel) => setCompose({ kind: 'status', channel })} onNewDeal={() => setNewDealOpen(true)} onDelete={onDelete}
            />
          </CustomerHeader>
          {notesFor === company.id && (
            <NotesPanel
              companyId={company.id} companyName={company.name} canEdit={canEditCompany}
              remarks={dealRemarks(companyDeals, (d) => dealLabel({ dealId: d.id }))} onClose={closeNotes}
            />
          )}
          {newDealOpen && (
            <NewDealModal
              companyId={company.id} companyName={company.name} products={productsQ.data ?? []} lenders={lendersQ.data ?? []}
              agents={usersQ.data} isAdmin={isAdmin} defaultProductId={settingsQ.data?.defaultProductId ?? null}
              onClose={() => setNewDealOpen(false)} onCreated={() => setNewDealOpen(false)}
            />
          )}
          {compose && <CustomerComposer companyId={company.id} kind={compose.kind} channel={compose.channel} onClose={() => setCompose(null)} />}

          {printing?.kind === 'onepager' && (
            <OnePagerWindow
              key={company.id} company={company} entity={entityLabel} deals={companyDeals} applications={allApps} products={productsQ.data ?? []}
              fileId={printing.fileId} pitchQ={pitchQ} pick={pick} fin={fin} loans={facilitiesQ.data} loadError={yearsQ.error ?? facilitiesQ.error}
              docs={{ inHand: docView?.inHand ?? [], pending: [...pending, ...query] }} canEdit={canEditCompany}
              canEditDeal={(d) => isAdmin || d.assignedToId === currentUser?.id}
              onChoose={() => { closePrint(); selectTab('financials'); }} onClose={closePrint}
            />
          )}
          {printing?.kind === 'note' && (
            <InternalNoteWindow
              key={company.id} company={company} entity={entityLabel} deals={companyDeals} applications={allApps} users={usersQ.data}
              pitchQ={pitchQ} pick={pick} fin={fin} loans={facilitiesQ.data} loadError={yearsQ.error ?? facilitiesQ.error}
              docs={{ inHand: docView?.inHand ?? [], pending: [...pending, ...query] }} dealLabel={dealLabel} onClose={closePrint}
            />
          )}

          <RecordTabs
            tabs={RECORD_TABS} current={tab} top={topH} onSelect={selectTab}
            counts={{ debt: facilitiesQ.data?.length, lenders: allApps.filter((a) => !isParked(a.status)).length, documents: pending.length + query.length, financials: yearsQ.data?.length }}
          />

          <div id="rec-tabpanel" role="tabpanel" aria-labelledby={`rec-tab-${tab}`} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {tab === 'overview' && (
              <>
                <WhereItStands applications={allApps} />
                {fin && <LenderLens fin={fin} emi={emi} onOpen={() => selectTab('financials')} />}
                {highlights && pick && <HighlightsPanel pick={pick} sections={highlights.sections} canEdit={canEditCompany} onOpen={() => selectTab('financials')} />}
                {companyDeals.length === 0 && (
                  <div className="panel"><div className="empty">No deals yet for this company.</div></div>
                )}
                {companyDeals.map((deal) => (
                  <DealPanel
                    key={deal.id}
                    deal={deal}
                    applications={dealApps[deal.id] || []}
                    products={productsQ.data ?? []}
                    users={usersQ.data}
                    isAdmin={isAdmin}
                    currentUserId={currentUser?.id}
                    showAssign={companyDeals.length > 1}
                  />
                ))}
              </>
            )}
            {tab === 'debt' && (
              <DebtPanel
                key={company.id} company={company} deals={companyDeals} applications={allApps} lenders={lendersQ.data ?? []}
                disbByApp={disbByApp} dealLabel={dealLabel} canEdit={canEditCompany} fin={fin}
              />
            )}
            {tab === 'lenders' && (
              <>
                <LendersGlance applications={allApps} />
                <LendersPanel
                  applications={allApps} lenders={lendersQ.data ?? []} products={productsQ.data ?? []} tranches={disbQ.data ?? []}
                  canEdit={(a) => isAdmin || companyDeals.some((d) => d.id === a.dealId && d.assignedToId === currentUser?.id)}
                  dealLabel={dealLabel} onOnePager={(a) => setPrinting({ kind: 'onepager', fileId: a.id })}
                >
                  <ProspectsList
                    key={company.id} company={company} deals={companyDeals} dealApps={dealApps} lenders={lendersQ.data ?? []}
                    products={productsQ.data ?? []} isAdmin={isAdmin} currentUserId={currentUser?.id} canEdit={canEditCompany}
                  />
                </LendersPanel>
              </>
            )}
            {tab === 'match' && (
              <MatchPanel
                key={company.id} company={company} deals={companyDeals} applications={allApps} lenders={lendersQ.data ?? []} products={productsQ.data ?? []}
                fin={facilitiesQ.data ? fin : undefined} emi={emi} inputError={yearsQ.error ?? facilitiesQ.error}
                onRetry={() => { if (yearsQ.isError) yearsQ.refetch(); if (facilitiesQ.isError) facilitiesQ.refetch(); }} onTab={selectTab}
              />
            )}
            {tab === 'charts' && (
              <ChartsPanel
                yearsQ={yearsQ} facilitiesQ={facilitiesQ} fin={fin} applications={allApps}
                docs={{ inHand: docView?.inHand.length ?? 0, pending: pending.length, query: query.length }}
              />
            )}
            {tab === 'documents' && (
              <div className="panel">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  Documents
                  {need.length > 0 && <span className="mono" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 11, color: 'var(--amber)' }}>{pending.length + query.length} outstanding</span>}
                  <ReadNewFiles className="btn gh" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--teal)' }} />
                </h3>
                <div style={{ padding: '0 17px 15px' }}>
                  {need.length ? (
                    <>
                      <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 9 }}>
                        {docView?.beforeLogin
                          ? <>Before Login — the pre-login documents only{docView.later ? `; ${docView.later} more once a file reaches Login` : ''}. </>
                          : <>A file has reached Login — the full checklist. </>}
                        Tick or cross to set a status; click a name to open its file.
                      </div>
                      <DocChips
                        need={needNames} records={records} disabled={!canEditCompany} onSetStatus={onSetDocStatus} listName={`${company.name} documents`}
                        driveLink={companyDeals.find((d) => d.driveFolderUrl)?.driveFolderUrl ?? null}
                      />
                      {pending.length > 0 && (
                        <div className="docHint" style={{ marginTop: 11 }}>
                          <IconMail />
                          <div style={{ flex: 1 }}>{pending.length} document{pending.length > 1 ? 's' : ''} still with the customer.</div>
                          <button className="btn gh" style={{ color: 'var(--wa)' }} onClick={() => setCompose({ kind: 'docs', channel: 'whatsapp' })}><IconWhatsapp />Chase</button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ fontSize: 12, color: 'var(--dim)' }}>No document checklist is set up for {entityLabel} yet. An admin can add one in Settings.</div>
                  )}
                </div>
              </div>
            )}
            {tab === 'financials' && (
              <>
                {pitchQ.isError && !highlights && (
                  <div className="panel"><div className="empty" style={{ color: 'var(--red)' }}>
                    Couldn't load the highlights: {errorMessage(pitchQ.error)}{' '}
                    <button type="button" className="btn gh" onClick={() => pitchQ.refetch()}>Retry</button>
                  </div></div>
                )}
                {highlights && figures && pick && (
                  <KeyDataPanel
                    key={`key-${company.id}`} company={company} figures={figures} highlights={highlights} pick={pick} canEdit={canEditCompany}
                    onOnePager={companyDeals.length ? () => setPrinting({ kind: 'onepager' }) : undefined}
                  />
                )}
                <FinancialsPanel key={company.id} company={company} yearsQ={yearsQ} fin={fin} emi={emi} canEdit={canEditCompany} />
              </>
            )}
            {tab === 'activity' && (companyDeals.length > 0 ? (
              <HistoryPanel
                deals={companyDeals} applications={allApps} lenders={lendersQ.data ?? []} products={productsQ.data ?? []}
                messages={commsQ.data ?? []} disbByApp={disbByApp}
              />
            ) : (
              <div className="panel"><div className="empty">No activity yet. It starts with the first deal.</div></div>
            ))}
            {tab === 'details' && (
              <>
                <div className="panel">
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    Details
                    {canEditCompany && <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 400, color: 'var(--dim)' }}>click any value to edit</span>}
                  </h3>
                  <div style={{ padding: '0 18px 16px' }}>
                    <CompanyNames key={company.id} company={company} canEdit={canEditCompany} />
                    <div className="dRow"><span className="dK">Entity type</span><span className="dV">
                      <select className="q" disabled={!canEditCompany} value={company.entityType} onChange={(e) => updateCompany.mutate({ company, changes: { entityType: e.target.value as EntityType } })}>
                        {Object.entries(ENTITY_TYPE_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                      </select>
                    </span></div>
                    <CreditProfileRows key={`credit-${company.id}`} company={company} canEdit={canEditCompany} />
                    <div className="dRow"><span className="dK">Email</span><span className="dV"><EditableCell disabled={!canEditCompany} value={company.contactEmail} placeholder="add email — every mail action uses it" width={220} onCommit={(v) => updateCompany.mutate({ company, changes: { contactEmail: strOrNull(v) } })} /></span></div>
                    <div className="dRow"><span className="dK">Phone</span><span className="dV"><EditableCell disabled={!canEditCompany} value={company.contactPhone} placeholder="add phone — WhatsApp uses it" width={170} onCommit={(v) => updateCompany.mutate({ company, changes: { contactPhone: strOrNull(v) } })} /></span></div>
                  </div>
                </div>
                {companyDeals.map((deal) => (
                  <DealDetailsPanel
                    key={deal.id}
                    deal={deal}
                    applications={dealApps[deal.id] || []}
                    lenders={lendersQ.data ?? []}
                    products={productsQ.data ?? []}
                    companyEmail={company.contactEmail}
                    isAdmin={isAdmin}
                    currentUserId={currentUser?.id}
                  />
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default CustomerDetail;
