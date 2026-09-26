import { useMemo, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { ENTITY_TYPE_LABELS } from '../types/company';
import { entityChecklist, type DocRecord } from '../types/documents';
import { DocChips } from '../components/shared/DocChips';
import { IconChevR, IconChevD, IconRefresh, IconWhatsapp, IconMail, IconCheck, IconSpark, IconDownload } from '../components/icons/icon';
import { SourcesBar, defaultSources } from '../components/shared/SourcesBar';
import { DOC_STATES } from '../types/pipeline';
import { mockCompanies, dealsForCompany, lenderNameFor, mockApplications, mockCompanyDocs } from '../data/mockData';
import { CommonActions } from '../components/shared/CommonActions';

// TODO: replace with real shared data + `GET/PATCH /api/documents` once the
// backend exists. Reads the same mock dataset as the other pages.
export const Documents: FC = () => {
  const navigate = useNavigate();
  const [docs, setDocs] = useState<Record<string, Record<string, DocRecord>>>(mockCompanyDocs);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const anySrc = defaultSources.some((s) => s.connected); // TODO: real S.sources[x].on once sources exist

  const rows = useMemo(() => mockCompanies.map((c) => {
    const need = entityChecklist(ENTITY_TYPE_LABELS[c.entityType]);
    const records = docs[c.id] || {};
    const inHand = need.filter((n) => ['received', 'sent'].includes((records[n] || {}).st || 'pending'));
    const pending = need.filter((n) => !['received', 'sent', 'query'].includes((records[n] || {}).st || 'pending'));
    const query = need.filter((n) => (records[n] || {}).st === 'query');
    const dealIds = new Set(dealsForCompany(c.id).map((d) => d.id));
    const lenders = [...new Set(
      mockApplications.filter((a) => dealIds.has(a.dealId)).map((a) => lenderNameFor(a.lenderId)),
    )].filter((l) => l !== 'Unassigned');
    return { c, need, records, inHand, pending, query, lenders, fullyDocumented: need.length > 0 && inHand.length === need.length };
  }).filter((r) => !r.fullyDocumented || r.query.length), [docs]);

  const totNeed = rows.reduce((s, r) => s + r.need.length, 0);
  const totIn = rows.reduce((s, r) => s + r.inHand.length, 0);
  const totOut = rows.reduce((s, r) => s + r.pending.length + r.query.length, 0);
  const totQ = rows.reduce((s, r) => s + r.query.length, 0);

  const setDocStatus = (customerId: string, docName: string, status: string) => {
    setDocs((prev) => ({
      ...prev,
      [customerId]: { ...(prev[customerId] || {}), [docName]: { ...(prev[customerId]?.[docName] || { src: '', link: '', at: '' }), st: status } },
    }));
  };

  return (
    <>
      <div className="top">
        <div><h1>Documents</h1><div className="subT">Every customer still owing something, in one queue</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>
      <div className="body">
        {/* ===== head: stat strip + legend + actions ===== */}
        <div className="docSum">
          <div><div className="lbl">Files chasing documents</div><div className="n mono">{rows.length}</div></div>
          <div><div className="lbl">Outstanding</div><div className="n mono" style={{ color: 'var(--amber)' }}>{totOut}</div></div>
          <div><div className="lbl">Queried by lender</div><div className="n mono" style={{ color: totQ ? 'var(--red)' : 'var(--dim)' }}>{totQ}</div></div>
          <div><div className="lbl">In hand</div><div className="n mono" style={{ color: 'var(--gold)' }}>{totIn}{totNeed ? ` / ${totNeed}` : ''}</div></div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="legend">
              {DOC_STATES.map((s) => <span key={s.id}><i style={{ background: s.c }} />{s.n}</span>)}
            </span>
            <button className="btn"><IconRefresh />Read new files</button>
            <button className="btn"><IconDownload />Download all</button>
          </div>
        </div>
        {!anySrc && (
          <div className="docHint" style={{ marginTop: 11 }}>
            <IconSpark />
            <div style={{ flex: 1 }}>
              Nothing is connected yet, so every status here was set by hand. Connect Drive, WhatsApp or email
              below and documents start filing themselves.
            </div>
            <button className="btn" onClick={() => navigate('/settings')}>Connect Drive</button>
          </div>
        )}

        <div style={{ marginTop: 13, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.length ? rows.map(({ c, need, records, inHand, pending, query, lenders }) => {
            const open = !!expanded[c.id];
            const pct = need.length ? Math.round((inHand.length / need.length) * 100) : 0;
            return (
              <div className="docRow" key={c.id}>
                <div className="docHead" onClick={() => setExpanded((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}>
                  <span style={{ color: 'var(--dim)' }}>{open ? <IconChevD /> : <IconChevR />}</span>
                  <button className="heroLink" style={{ fontSize: 13 }} title={c.name} onClick={(e) => { e.stopPropagation(); navigate(`/customers/${c.id}`); }}>{c.name}</button>
                  <span style={{ display: 'flex', gap: 4 }}>
                    {lenders.slice(0, 3).map((l) => <span key={l} className="chip" style={{ fontSize: 10 }}>{l}</span>)}
                  </span>
                  <span className="progWrap" title={`${inHand.length} of ${need.length} in hand`}>
                    <span className="progBar"><i style={{ width: `${pct}%`, background: pct === 100 ? 'var(--gold)' : 'var(--teal)' }} /></span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{pct}%</span>
                  </span>
                  {pending.length + query.length === 0
                    ? <span className="mono" style={{ fontSize: 11, color: 'var(--teal)' }}>✓ fully documented</span>
                    : <span className="mono" style={{ fontSize: 12, color: 'var(--amber)' }}>{pending.length + query.length} outstanding</span>}
                  {query.length > 0 && <span className="mono" style={{ fontSize: 11, color: 'var(--red)' }}>{query.length} queried</span>}
                  <span style={{ marginLeft: 'auto', display: 'flex', gap: 3 }}>
                    <button className="gearbtn" title="Read new files from your connected sources" aria-label="Read new files from your connected sources" onClick={(e) => e.stopPropagation()}><IconRefresh /></button>
                    <button className="gearbtn" title="Nudge over WhatsApp" aria-label="Nudge over WhatsApp" onClick={(e) => e.stopPropagation()}><IconWhatsapp /></button>
                    <button className="gearbtn" title="Nudge over email" aria-label="Nudge over email" onClick={(e) => e.stopPropagation()}><IconMail /></button>
                  </span>
                </div>
                {open && (
                  <div className="docBody">
                    <div style={{ paddingTop: 11 }}>
                      <DocChips need={need} records={records} onSetStatus={(n, s) => setDocStatus(c.id, n, s)} />
                    </div>
                    <div style={{ display: 'flex', gap: 10, marginTop: 11, alignItems: 'center', flexWrap: 'wrap' }}>
                      <button className="btn gh" style={{ fontSize: 12, color: 'var(--teal)' }}><IconRefresh />Read new files</button>
                      <button className="btn gh" style={{ fontSize: 12, color: '#1E8E5A' }}><IconWhatsapp />Chase on WhatsApp</button>
                      <button className="btn gh" style={{ fontSize: 12 }}><IconMail />Chase by email</button>
                      <button className="btn gh" style={{ fontSize: 12 }} onClick={() => need.forEach((n) => setDocStatus(c.id, n, 'received'))}><IconCheck />Mark all received</button>
                      <span style={{ fontSize: 11, color: 'var(--dim)', marginLeft: 'auto' }}>documents are read automatically · click one to view it or correct its status</span>
                    </div>
                  </div>
                )}
              </div>
            );
          }) : (
            <div className="panel">
              <div style={{ padding: '34px 20px', textAlign: 'center' }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>Every live file is fully documented</div>
                <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 6, maxWidth: 420, marginInline: 'auto', lineHeight: 1.6 }}>
                  Anything a customer still owes you will show up here the moment it is missing — with a chase button beside it.
                </div>
                <button className="btn" style={{ marginTop: 14 }} onClick={() => navigate('/customers')}>Go to customers</button>
              </div>
            </div>
          )}
          <div className="panel">
            <h3>Connected sources</h3>
            <div style={{ padding: '0 12px 12px' }}><SourcesBar sources={defaultSources} /></div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Documents;
