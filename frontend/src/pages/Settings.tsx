import { useState, type FC } from 'react';
import { REM_WIN } from '../types/reminder';
import { PRODUCTS } from '../types/pipeline';
import { ENTITY_TYPES, DOC_SETS, LENDER_DOCS, type EntityType, type ChecklistCategories } from '../types/documents';
import { SourcesBar, defaultSources } from '../components/shared/SourcesBar';
import { IconDownload, IconRefresh, IconPlus, IconX } from '../components/icons/icon';
import { exportBookCsv } from '../lib/exportCsv';
import { showToast } from '../components/shared/Toast';
import { mockCompanies, mockDeals, mockApplications, mockLenders, mockDisbursements, mockCompanyDocs } from '../data/mockData';
import { CommonActions } from '../components/shared/CommonActions';

// TODO: replace with real workspace settings (`GET/PATCH /api/settings`)
// and real book stats (`GET /api/stats`) once the backend exists.
const isAdmin = true;

export const Settings: FC = () => {
  const [remPushDays, setRemPushDays] = useState(3);
  const [remDefaultWin, setRemDefaultWin] = useState('now');
  const [defaultProduct, setDefaultProduct] = useState('TL');
  const [editingDocs, setEditingDocs] = useState(false);
  const [overrides, setOverrides] = useState<Partial<Record<EntityType, ChecklistCategories>>>({});
  const [addDrafts, setAddDrafts] = useState<Record<string, string>>({});

  const catsFor = (et: EntityType) => overrides[et] || DOC_SETS[et];

  const removeItem = (et: EntityType, cat: string, item: string) => {
    setOverrides((prev) => {
      const cur = prev[et] || DOC_SETS[et];
      return { ...prev, [et]: { ...cur, [cat]: cur[cat].filter((x) => x !== item) } };
    });
  };
  const addItem = (et: EntityType, cat: string) => {
    const key = `${et}|${cat}`;
    const val = (addDrafts[key] || '').trim();
    if (!val) return;
    setOverrides((prev) => {
      const cur = prev[et] || DOC_SETS[et];
      return { ...prev, [et]: { ...cur, [cat]: [...cur[cat], val] } };
    });
    setAddDrafts((prev) => ({ ...prev, [key]: '' }));
  };
  const resetToDefault = (et: EntityType) => setOverrides((prev) => { const next = { ...prev }; delete next[et]; return next; });

  return (
    <>
      <div className="top"><div><h1>Settings</h1><div className="subT">Workspace, checklist and account</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div></div>
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 960 }}>
          {/* ===== storage note ===== */}
          <div className="panel" style={{ borderColor: 'var(--amb)' }}>
            <h3>This copy is saved to this browser only</h3>
            <div style={{ padding: '0 18px 16px', fontSize: 12, color: 'var(--mut)', lineHeight: 1.7, maxWidth: 560 }}>
              There's no backend yet, so everything you enter stays in this browser tab and is lost on refresh.
              Use Export Excel to take data out until the real API is wired up.
            </div>
          </div>

          {/* ===== account ===== */}
          <div className="panel">
            <h3>Your account</h3>
            <div style={{ padding: '0 18px 16px', maxWidth: 460 }}>
              <div style={{ fontSize: 12, color: 'var(--mut)', marginBottom: 10 }}>Signed in as <b>You</b> · {isAdmin ? 'Admin' : 'Agent'}</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input type="password" autoComplete="current-password" placeholder="Current password" style={{ width: 160 }} />
                <input type="password" autoComplete="new-password" placeholder="New password" style={{ width: 160 }} />
                <button className="btn">Change password</button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 8 }}>
                Passwords are stored as a hash — nobody, including the admin, can read yours back; an admin can only reset it.
              </div>
            </div>
          </div>

          {/* ===== connected sources ===== */}
          {isAdmin && (
            <div className="panel">
              <h3>Connected sources</h3>
              <div style={{ padding: '0 12px 12px' }}><SourcesBar sources={defaultSources} /></div>
            </div>
          )}

          {/* ===== reminders ===== */}
          {isAdmin && (
            <div className="panel">
              <h3>Reminders</h3>
              <div style={{ padding: '0 18px 16px', display: 'flex', flexDirection: 'column', gap: 13, maxWidth: 460 }}>
                <label style={{ display: 'block' }}>
                  <div className="lbl">Push selected reminders forward by</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <input type="number" min={1} max={90} value={remPushDays} style={{ width: 80 }} onChange={(e) => setRemPushDays(Number(e.target.value))} />
                    <span style={{ fontSize: 11, color: 'var(--dim)' }}>days — this is what "Send after N days" uses on the Reminders page</span>
                  </div>
                </label>
                <label style={{ display: 'block' }}>
                  <div className="lbl">Default window when opening Reminders</div>
                  <select className="q" style={{ width: 180, marginTop: 4 }} value={remDefaultWin} onChange={(e) => setRemDefaultWin(e.target.value)}>
                    {REM_WIN.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </label>
                <div style={{ fontSize: 11, color: 'var(--dim)' }}>Reminders are manual only — nothing is sent on its own. Tick the reminders you want, then send now or push them out.</div>
              </div>
            </div>
          )}

          {/* ===== new customer defaults ===== */}
          {isAdmin && (
            <div className="panel">
              <h3>New customer defaults</h3>
              <div style={{ padding: '0 18px 16px', maxWidth: 460 }}>
                <label style={{ display: 'block' }}>
                  <div className="lbl">Default product for new customers</div>
                  <select className="q" style={{ width: 200, marginTop: 4 }} value={defaultProduct} onChange={(e) => setDefaultProduct(e.target.value)}>
                    {PRODUCTS.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* ===== your book ===== */}
          <div className="panel">
            <h3>Your book</h3>
            <div style={{ padding: '0 18px 16px' }}>
              <div className="covLine" style={{ boxShadow: 'none' }}>
                {[['Customers', 0], ['Lender files', 0], ['Lenders', 0], ['Products', 0], ['Documents tracked', 0]].map(([l, v], i) => (
                  <span key={i}><b className="mono">{v}</b>{l}</span>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 9, marginTop: 13, flexWrap: 'wrap' }}>
                <button
                  className="btn pri"
                  onClick={() => {
                    // TODO: use real shared/live data once the backend exists.
                    const n = exportBookCsv(mockCompanies, mockDeals, mockApplications, mockLenders, mockDisbursements, mockCompanyDocs);
                    showToast(`Exported ${n} row${n === 1 ? '' : 's'} to CSV`);
                  }}
                >
                  <IconDownload />Export to Excel
                </button>
                <button className="btn"><IconRefresh />Resync sources</button>
                {isAdmin && <button className="btn gh" style={{ marginLeft: 'auto', color: 'var(--red)' }}>Reset to source data</button>}
              </div>
              <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 9 }}>
                Export carries every column including mandate terms and document counts{isAdmin ? '' : ', for the files assigned to you'}.{' '}
                {isAdmin && 'Reset discards every agent\u2019s edits and reloads the book exactly as imported.'}
              </div>
            </div>
          </div>

          {/* ===== document checklist editor ===== */}
          {isAdmin && (
            <>
              <div className="panel">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  Document checklists
                  <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--dim)' }}>what a customer must supply, by entity type — used on the Documents page</span>
                  <button className={`btn${editingDocs ? ' pri' : ' gh'}`} style={{ marginLeft: 'auto', fontSize: 11 }} onClick={() => setEditingDocs((e) => !e)}>
                    {editingDocs ? 'Done editing' : <><IconPlus />Edit checklists</>}
                  </button>
                </h3>
              </div>
              {ENTITY_TYPES.map((et) => {
                const cats = catsFor(et);
                const n = Object.values(cats).flat().length;
                const isCustom = !!overrides[et];
                return (
                  <div className="panel" key={et}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      {et} checklist · {n} items
                      {editingDocs && isCustom && (
                        <button className="btn gh" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--red)' }} onClick={() => resetToDefault(et)}>Reset to default</button>
                      )}
                    </h3>
                    <div style={{ padding: '0 18px 16px' }}>
                      {Object.keys(cats).map((cat) => (
                        <div key={cat} style={{ marginBottom: 10 }}>
                          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--gold)', marginBottom: 4 }}>{cat}</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: editingDocs ? 6 : 0 }}>
                            {cats[cat].map((x) => (
                              <span className="chip" style={{ color: 'var(--mut)' }} key={x}>
                                {x}
                                {editingDocs && (
                                  <button title="Remove" style={{ marginLeft: 5, color: 'var(--red)' }} onClick={() => removeItem(et, cat, x)}><IconX /></button>
                                )}
                              </span>
                            ))}
                          </div>
                          {editingDocs && (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <input
                                placeholder={`Add a document to ${cat}`} style={{ flex: 1, maxWidth: 320, fontSize: 12 }}
                                value={addDrafts[`${et}|${cat}`] || ''}
                                onChange={(e) => setAddDrafts((prev) => ({ ...prev, [`${et}|${cat}`]: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addItem(et, cat); } }}
                              />
                              <button className="btn gh" style={{ fontSize: 11 }} onClick={() => addItem(et, cat)}><IconPlus />Add</button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {/* ===== lender empanelment checklist (fixed, not editable) ===== */}
          <div className="panel">
            <h3>Lender empanelment checklist · {LENDER_DOCS.length} items</h3>
            <div style={{ padding: '0 18px 16px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {LENDER_DOCS.map((x) => <span className="chip" style={{ color: 'var(--mut)' }} key={x}>{x}</span>)}
              </div>
            </div>
          </div>

          {/* ===== keyboard ===== */}
          <div className="panel">
            <h3>Keyboard</h3>
            <div style={{ padding: '0 18px 16px', fontSize: 12, color: 'var(--mut)', lineHeight: 1.9 }}>
              <b className="mono">⌘K</b> command palette &nbsp;·&nbsp; <b className="mono">N</b> new customer &nbsp;·&nbsp; <b className="mono">Esc</b> close
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Settings;
