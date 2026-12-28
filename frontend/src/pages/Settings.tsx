import { useMemo, useState, type FC, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { REM_WIN } from '../types/reminder';
import { ENTITY_TYPE_LABELS, type EntityType } from '../types/company';
import { SourcesBar, defaultSources } from '../components/shared/SourcesBar';
import { IconDownload, IconPlus, IconX } from '../components/icons/icon';
import { exportBookCsv } from '../lib/exportCsv';
import { getTheme, setTheme, type ThemeName } from '../lib/theme';
import { showToast } from '../components/shared/Toast';
import { CommonActions } from '../components/shared/CommonActions';
import { DataQualityPanel } from '../components/settings/DataQualityPanel';
import { InvestorsPanel } from '../components/settings/InvestorsPanel';
import { useAuth } from '../context/AuthContext';
import { useBook } from '../lib/book';
import {
  useChecklistItems, useLenders, useProducts, useSettings, type ApiChecklistItem, type ApiProduct, type ApiSettings,
} from '../lib/queries';
import {
  useCreateLender, useDeleteChecklistItem, useDeleteLender, useSaveChecklistItem, useSaveProduct, useUpdateSettings,
} from '../lib/mutations';

const ENTITY_TYPES = Object.keys(ENTITY_TYPE_LABELS) as EntityType[];

const THEME_OPTIONS: { id: ThemeName; name: string; note: string; key: string; swatches: [string, string, string, string, string] }[] = [
  { id: 'classic', name: 'Classic gold', note: 'Today\u2019s look, made easier to read', key: 'C', swatches: ['#FBFBFC', '#F7F7F8', '#FFFFFF', '#15181D', '#111418'] },
  { id: 'slate', name: 'Slate & Indigo', note: 'Light and calm, best for long days', key: 'A', swatches: ['#FFFFFF', '#F6F7F9', '#FFFFFF', '#4F46E5', '#0F172A'] },
  { id: 'ink', name: 'Ink & Emerald', note: 'Dark sidebar, premium feel', key: 'B', swatches: ['#0B1220', '#F7F8FA', '#FFFFFF', '#047857', '#111827'] },
  { id: 'ink-dark', name: 'Ink & Emerald, dark', note: 'Full dark mode for late work', key: 'B', swatches: ['#070B12', '#0B0F17', '#111827', '#34D399', '#E5E7EB'] },
];

const AppearancePanel: FC = () => {
  const [current, setCurrent] = useState<ThemeName>(() => getTheme());
  const pick = (id: ThemeName) => setCurrent(setTheme(id));

  return (
    <div className="panel fxAppear">
      <h3>
        Appearance
        <span className="fxSub">How the CRM looks in this browser. Layout, data and actions stay the same.</span>
      </h3>
      <div className="fxThemes" role="radiogroup" aria-label="Theme">
        {THEME_OPTIONS.map((t) => {
          const active = t.id === current;
          return (
            <button
              key={t.id}
              type="button"
              className={`fxThemeOpt${active ? ' on' : ''}`}
              role="radio"
              aria-checked={active}
              onClick={() => pick(t.id)}
            >
              <span className="fxSw" aria-hidden="true">
                {t.swatches.map((c, idx) => <i key={idx} style={{ background: c }} />)}
              </span>
              <span className="fxThemeT">
                <b>{t.name}</b>
                <span>{t.note}</span>
              </span>
              <span className="fxThemeK">Option {t.key}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const Settings: FC = () => {
  const { currentUser, changePassword } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const navigate = useNavigate();
  const book = useBook();
  const productsQ = useProducts();
  const settingsQ = useSettings();

  return (
    <>
      <div className="top">
        <div>
          <h1>Settings</h1>
          <div className="subT">Workspace, master data and account</div>
        </div>
        <div className="stgTopAct">
          <CommonActions />
        </div>
      </div>
      <div className="body">
        <div className="stgStack">
          <DataQualityPanel />
          <AppearancePanel />
          <AccountPanel
            name={currentUser?.fullName}
            email={currentUser?.email}
            isAdmin={isAdmin}
            changePassword={changePassword}
          />

          {isAdmin && (
            <div className="panel stgSources">
              <h3>Connected sources</h3>
              <div className="stgBody">
                <SourcesBar sources={defaultSources} />
              </div>
            </div>
          )}

          {isAdmin && (
            settingsQ.isPending || productsQ.isPending ? (
              <div className="panel">
                <h3>Workspace</h3>
                <div className="stgBody"><div className="empty">Loading workspace settings…</div></div>
              </div>
            ) : settingsQ.isError || productsQ.isError ? (
              <div className="panel">
                <h3>Workspace</h3>
                <div className="stgBody">
                  <div className="empty" style={{ color: 'var(--red)', paddingLeft: 0 }}>
                    Could not load workspace settings.{' '}
                    <button
                      type="button"
                      className="btn gh"
                      onClick={() => { settingsQ.refetch(); productsQ.refetch(); }}
                    >
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            ) : settingsQ.data && productsQ.data ? (
              <WorkspacePanel
                key={settingsQ.data.updatedAt ?? 'defaults'}
                settings={settingsQ.data}
                products={productsQ.data}
              />
            ) : null
          )}

          <div className="panel">
            <h3>Your book</h3>
            <div className="stgBody">
              <div className="covLine stgBookLine">
                {([
                  ['Customers', book.companies.length],
                  ['Lender files', book.applications.length],
                  ['Lenders', book.lenders.length],
                  ['Products', (productsQ.data ?? []).filter((p) => p.isActive !== false).length],
                  ['Documents tracked', Object.values(book.docsByCompany).reduce((s, r) => s + Object.keys(r).length, 0)],
                ] as [string, number][]).map(([l, v]) => (
                  <span key={l}><b className="mono">{book.ready ? v : '…'}</b>{l}</span>
                ))}
              </div>
              <div className="stgBtnRow">
                <button
                  type="button"
                  className="btn pri"
                  disabled={!book.ready}
                  onClick={() => {
                    const n = exportBookCsv(book.companies, book.deals, book.applications, book.lenders, book.disbursements, book.docsByCompany);
                    showToast(`Exported ${n} row${n === 1 ? '' : 's'} to CSV`);
                  }}
                >
                  <IconDownload />Export to Excel
                </button>
                {isAdmin && (
                  <button type="button" className="btn" onClick={() => navigate('/import')}>
                    <IconPlus />Import from Excel
                  </button>
                )}
              </div>
              <div className="stgNote">
                Export carries every column including mandate terms and document counts{isAdmin ? '' : ', for the files assigned to you'}.
              </div>
            </div>
          </div>

          {isAdmin && <ProductsPanel productsQ={productsQ} />}
          {isAdmin && <LendersPanel />}
          {isAdmin && <InvestorsPanel />}
          {isAdmin && <ChecklistPanel />}

          <div className="panel">
            <h3>Keyboard</h3>
            <div className="stgBody stgKeys">
              <span><b className="mono">⌘K</b> command palette</span>
              <span aria-hidden="true">·</span>
              <span><b className="mono">⌘J</b> assistant</span>
              <span aria-hidden="true">·</span>
              <span><b className="mono">⌘B</b> sidebar</span>
              <span aria-hidden="true">·</span>
              <span><b className="mono">N</b> new customer</span>
              <span aria-hidden="true">·</span>
              <span><b className="mono">/</b> search</span>
              <span aria-hidden="true">·</span>
              <span><b className="mono">Esc</b> close</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

const AccountPanel: FC<{
  name: string | undefined;
  email: string | undefined;
  isAdmin: boolean;
  changePassword: (current: string, next: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}> = ({ name, email, isAdmin, changePassword }) => {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next.length < 8) {
      setError('Use at least 8 characters.');
      return showToast('Use at least 8 characters');
    }
    if (next.length > 72) {
      setError('Use at most 72 characters.');
      return showToast('Use at most 72 characters');
    }
    setBusy(true);
    const r = await changePassword(cur, next);
    setBusy(false);
    if (r.ok) {
      setCur('');
      setNext('');
      setError(null);
      showToast('Password changed');
    } else {
      setError(r.error);
      showToast(r.error, 5000);
    }
  };

  return (
    <div className="panel">
      <h3>Your account</h3>
      <form className="stgBody stgNarrow" onSubmit={submit}>
        <div className="stgMeta">
          Signed in as <b>{name || 'You'}</b> · {isAdmin ? 'Admin' : 'Agent'}
        </div>
        <div className="stgPwRow">
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Current password"
            aria-label="Current password"
            value={cur}
            onChange={(e) => { setCur(e.target.value); if (error) setError(null); }}
            className="stgPwIn"
            required
          />
          <input
            type="password"
            autoComplete="new-password"
            placeholder="New password"
            aria-label="New password"
            value={next}
            onChange={(e) => { setNext(e.target.value); if (error) setError(null); }}
            className="stgPwIn"
            required
            minLength={8}
            maxLength={72}
          />
          <button className="btn" type="submit" disabled={busy || !cur || !next}>
            {busy ? 'Changing…' : 'Change password'}
          </button>
        </div>
        {error && <div className="stgError" role="alert">{error}</div>}
        <div className="stgNote">
          {email ? <>Your login is <b>{email}</b>. </> : null}
          Passwords are stored as a hash — nobody, including the admin, can read yours back; an admin can only reset it.
        </div>
      </form>
    </div>
  );
};

const WorkspacePanel: FC<{ settings: ApiSettings; products: ApiProduct[] }> = ({ settings, products }) => {
  const [pushDays, setPushDays] = useState(String(settings.remPushDays));
  const [win, setWin] = useState(settings.remDefaultWin);
  const [product, setProduct] = useState(settings.defaultProductId ?? '');
  const update = useUpdateSettings();
  const dirty = pushDays !== String(settings.remPushDays) || win !== settings.remDefaultWin || product !== (settings.defaultProductId ?? '');

  const save = () => {
    const n = Number(pushDays);
    if (!Number.isInteger(n) || n < 1 || n > 90) return showToast('Push window is 1–90 days');
    update.mutate({ remPushDays: n, remDefaultWin: win, defaultProductId: product || null }, { onSuccess: () => showToast('Settings saved') });
  };

  return (
    <div className="panel">
      <h3>Workspace</h3>
      <div className="stgBody stgNarrow stgFields">
        <div className="stgSubGroup">
          <div className="stgSubTitle">Reminders</div>
          <label className="stgField">
            <div className="lbl">Push selected reminders forward by</div>
            <div className="stgInline">
              <input
                type="number"
                min={1}
                max={90}
                value={pushDays}
                className="stgDaysIn"
                onChange={(e) => setPushDays(e.target.value)}
              />
              <span className="stgHint">days — what &ldquo;Send after N days&rdquo; uses on the Reminders page</span>
            </div>
          </label>
          <label className="stgField">
            <div className="lbl">Default window when opening Reminders</div>
            <select
              className="q stgSel"
              value={win}
              onChange={(e) => setWin(e.target.value as ApiSettings['remDefaultWin'])}
            >
              {REM_WIN.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <div className="stgNote" style={{ marginTop: 0 }}>
            Reminders are manual only — nothing is sent on its own. Tick the reminders you want, then send now or push them out.
          </div>
        </div>

        <div className="stgSubGroup stgSubGroupSep">
          <div className="stgSubTitle">New customer defaults</div>
          <label className="stgField">
            <div className="lbl">Default product for new customers</div>
            <select className="q stgSelWide" value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="">None</option>
              {products.filter((p) => p.isActive !== false || p.id === product).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <button type="button" className="btn pri" disabled={!dirty || update.isPending} onClick={save}>
            {update.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
};

const ProductRow: FC<{
  p: ApiProduct;
  pending: boolean;
  onSave: (p: ApiProduct, changes: Partial<ApiProduct>) => void;
}> = ({ p, pending, onSave }) => {
  const [code, setCode] = useState(p.code);
  const [name, setName] = useState(p.name);

  const commitCode = () => {
    const trimmed = code.trim();
    if (!trimmed) {
      setCode(p.code);
      return showToast('A product needs a code');
    }
    if (trimmed !== p.code) onSave(p, { code: trimmed });
  };

  const commitName = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(p.name);
      return showToast('A product needs a name');
    }
    if (trimmed !== p.name) onSave(p, { name: trimmed });
  };

  return (
    <div className={`stgProdRow${p.isActive === false ? ' isOff' : ''}`}>
      <input
        value={code}
        aria-label={`Product code for ${p.name}`}
        className="stgProdCode"
        onChange={(e) => setCode(e.target.value)}
        onBlur={commitCode}
      />
      <input
        value={name}
        aria-label={`Product name for ${p.name}`}
        className="stgProdName"
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
      />
      <button
        type="button"
        className="btn gh stgProdBtn"
        disabled={pending}
        onClick={() => onSave(p, { isActive: p.isActive === false })}
      >
        {p.isActive === false ? 'Reactivate' : 'Deactivate'}
      </button>
    </div>
  );
};

const ProductsPanel: FC<{ productsQ: ReturnType<typeof useProducts> }> = ({ productsQ }) => {
  const save = useSaveProduct();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const products = productsQ.data ?? [];
  const sorted = [...products].sort((a, b) => Number(b.isActive !== false) - Number(a.isActive !== false) || a.name.localeCompare(b.name));

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return showToast('A product needs a code and a name');
    save.mutate({ code, name, isActive: true }, { onSuccess: (p) => { setCode(''); setName(''); showToast(`${p.name} added`); } });
  };
  const rename = (p: ApiProduct, changes: Partial<ApiProduct>) => {
    const next = { ...p, ...changes };
    if (!next.name.trim() || !next.code.trim() || (next.name === p.name && next.code === p.code && next.isActive === p.isActive)) return;
    save.mutate({ id: p.id, code: next.code, name: next.name, isActive: next.isActive !== false });
  };

  return (
    <div className="panel">
      <h3>
        Products
        <span className="stgSub">what files can be logged under</span>
      </h3>
      <div className="stgBody">
        {productsQ.isPending ? (
          <div className="empty" style={{ paddingLeft: 0 }}>Loading products…</div>
        ) : productsQ.isError ? (
          <div className="empty" style={{ color: 'var(--red)', paddingLeft: 0 }}>
            Could not load products. <button type="button" className="btn gh" onClick={() => productsQ.refetch()}>Retry</button>
          </div>
        ) : (
          <>
            {!sorted.length && <div className="empty" style={{ paddingLeft: 0 }}>No products yet.</div>}
            <div className="stgProdList">
              {sorted.map((p) => (
                <ProductRow key={`${p.id}-${p.code}-${p.name}`} p={p} pending={save.isPending} onSave={rename} />
              ))}
            </div>
            <form onSubmit={add} className="stgAddRow">
              <input
                placeholder="Code, e.g. TL"
                aria-label="New product code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="stgProdCode"
              />
              <input
                placeholder="Name, e.g. Term Loan"
                aria-label="New product name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="stgProdName"
              />
              <button className="btn" type="submit" disabled={save.isPending}><IconPlus />Add product</button>
            </form>
            <div className="stgNote">
              Deactivating hides a product from new files; files already logged under it keep it.
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const LendersPanel: FC = () => {
  const lendersQ = useLenders();
  const create = useCreateLender();
  const del = useDeleteLender();
  const [name, setName] = useState('');
  const lenders = [...(lendersQ.data ?? [])].sort((a, b) => a.name.localeCompare(b.name));

  const add = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (lenders.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) return showToast('That lender is already on the list');
    create.mutate(trimmed, { onSuccess: (l) => { setName(''); showToast(`${l.name} added — set their terms on the lender's page`); } });
  };

  return (
    <div className="panel">
      <h3>
        Lenders
        <span className="stgSub">agreement and payout terms live on each lender&apos;s page</span>
      </h3>
      <div className="stgBody">
        {lendersQ.isPending ? (
          <div className="empty" style={{ paddingLeft: 0 }}>Loading lenders…</div>
        ) : lendersQ.isError ? (
          <div className="empty" style={{ color: 'var(--red)', paddingLeft: 0 }}>
            Could not load lenders. <button type="button" className="btn gh" onClick={() => lendersQ.refetch()}>Retry</button>
          </div>
        ) : (
          <>
            {!lenders.length ? (
              <div className="empty" style={{ paddingLeft: 0 }}>No lenders on the list yet.</div>
            ) : (
              <div className="stgChipWrap">
                {lenders.map((l) => (
                  <span className="chip stgChip" key={l.id}>
                    {l.name}
                    <button
                      type="button"
                      className="stgChipDel"
                      title={`Remove ${l.name}`}
                      aria-label={`Remove ${l.name}`}
                      disabled={del.isPending}
                      onClick={() => {
                        if (window.confirm(`Remove ${l.name} from the lender list? Files already with them keep the name.`)) del.mutate(l.id);
                      }}
                    >
                      <IconX />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <form onSubmit={add} className="stgAddRow">
              <input
                placeholder="New lender name"
                aria-label="New lender name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="stgLenderIn"
              />
              <button className="btn" type="submit" disabled={create.isPending}><IconPlus />Add lender</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

const ChecklistPanel: FC = () => {
  const itemsQ = useChecklistItems();
  const [editing, setEditing] = useState(false);
  const groups = useMemo(() => {
    const items = itemsQ.data ?? [];
    const scopes: { key: string; title: string; entityType: EntityType | null; scope: 'CUSTOMER' | 'LENDER'; items: ApiChecklistItem[] }[] = [
      ...ENTITY_TYPES.map((et) => ({
        key: et, title: `${ENTITY_TYPE_LABELS[et]} checklist`, entityType: et, scope: 'CUSTOMER' as const,
        items: items.filter((i) => i.scope !== 'LENDER' && i.entityType === et),
      })),
      { key: 'LENDER', title: 'Lender empanelment checklist', entityType: null, scope: 'LENDER' as const, items: items.filter((i) => i.scope === 'LENDER') },
    ];
    return scopes;
  }, [itemsQ.data]);

  return (
    <>
      <div className="panel stgDocHead">
        <h3>
          Document checklists
          <button
            type="button"
            className={`btn${editing ? ' pri' : ' gh'} stgEditBtn`}
            onClick={() => setEditing((e) => !e)}
          >
            {editing ? 'Done editing' : <><IconPlus />Edit checklists</>}
          </button>
          <span className="stgSub">
            what a customer or lender must supply — used on the Documents page.{' '}
            <b style={{ color: 'var(--teal)' }}>PRE</b> = asked for before Login;{' '}
            <b style={{ color: 'var(--mut)' }}>POST</b> = appears once a file reaches Login
            {editing ? ' (click the tag to switch)' : ''}
          </span>
        </h3>
      </div>
      {itemsQ.isPending ? (
        <div className="panel"><div className="stgBody" style={{ paddingTop: 18 }}><div className="empty">Loading document checklists…</div></div></div>
      ) : itemsQ.isError ? (
        <div className="panel">
          <div className="stgBody" style={{ paddingTop: 18 }}>
            <div className="empty" style={{ color: 'var(--red)', paddingLeft: 0 }}>
              Could not load document checklists. <button type="button" className="btn gh" onClick={() => itemsQ.refetch()}>Retry</button>
            </div>
          </div>
        </div>
      ) : (
        groups.map(({ key, ...g }) => <ChecklistGroup key={key} {...g} editing={editing} />)
      )}
    </>
  );
};

const ChecklistGroup: FC<{
  title: string; entityType: EntityType | null; scope: 'CUSTOMER' | 'LENDER'; items: ApiChecklistItem[]; editing: boolean;
}> = ({ title, entityType, scope, items, editing }) => {
  const save = useSaveChecklistItem();
  const del = useDeleteChecklistItem();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [newCat, setNewCat] = useState('');

  const cats = useMemo(() => {
    const m = new Map<string, ApiChecklistItem[]>();
    [...items].sort((a, b) => a.sortOrder - b.sortOrder).forEach((i) => m.set(i.category || 'Other', [...(m.get(i.category || 'Other') ?? []), i]));
    return m;
  }, [items]);
  const maxSort = items.reduce((m, i) => Math.max(m, i.sortOrder), 0);

  const add = (category: string) => {
    const docName = (drafts[category] || '').trim();
    if (!docName) return;
    if (items.some((i) => i.docName.toLowerCase() === docName.toLowerCase())) return showToast('Already on this checklist');
    save.mutate({ scope, entityType, category, docName, sortOrder: maxSort + 1, isRequired: true }, {
      onSuccess: () => {
        setDrafts((p) => ({ ...p, [category]: '' }));
        if (newCat.trim() === category) setNewCat('');
      },
    });
  };

  const categories = [...cats.keys(), ...(newCat.trim() && !cats.has(newCat.trim()) ? [newCat.trim()] : [])];

  return (
    <div className="panel">
      <h3>
        {title} · {items.length} items{scope === 'CUSTOMER' && ` · ${items.filter((i) => i.phase === 'pre').length} before login`}
      </h3>
      <div className="stgBody">
        {!categories.length && <div className="stgEmpty">Nothing on this checklist yet.</div>}
        {categories.map((cat) => (
          <div key={cat} className="stgCatBlock">
            <div className="stgCatTitle">{cat}</div>
            <div className={`stgChipWrap${editing ? ' isEditing' : ''}`}>
              {(cats.get(cat) ?? []).map((i) => (
                <span className="chip stgChip" key={i.id}>
                  {scope === 'CUSTOMER' && (
                    <button
                      type="button"
                      disabled={!editing || save.isPending}
                      title={editing ? `Switch to ${i.phase === 'pre' ? 'after' : 'before'} login` : i.phase === 'pre' ? 'Asked before login' : 'Asked once a file reaches Login'}
                      onClick={() => save.mutate({
                        id: i.id, scope, entityType, category: i.category, docName: i.docName, sortOrder: i.sortOrder, isRequired: i.isRequired,
                        phase: i.phase === 'pre' ? 'post' : 'pre',
                      })}
                      className={`stgPhaseBtn${i.phase === 'pre' ? ' isPre' : ''}`}
                    >
                      {i.phase === 'pre' ? 'PRE' : 'POST'}
                    </button>
                  )}
                  <span>{i.docName}</span>
                  {editing && (
                    <button
                      type="button"
                      className="stgChipDel"
                      title="Remove"
                      aria-label={`Remove ${i.docName}`}
                      onClick={() => del.mutate(i.id)}
                    >
                      <IconX />
                    </button>
                  )}
                </span>
              ))}
            </div>
            {editing && (
              <div className="stgCatAddRow">
                <input
                  placeholder={`Add a document to ${cat}`}
                  aria-label={`Add a document to ${cat}`}
                  className="stgCatDocIn"
                  value={drafts[cat] || ''}
                  onChange={(e) => setDrafts((p) => ({ ...p, [cat]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(cat); } }}
                />
                <button type="button" className="btn gh stgProdBtn" disabled={save.isPending} onClick={() => add(cat)}>
                  <IconPlus />Add
                </button>
              </div>
            )}
          </div>
        ))}
        {editing && (
          <input
            placeholder="New category…"
            aria-label={`New category for ${title}`}
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            className="stgNewCatIn"
          />
        )}
      </div>
    </div>
  );
};

export default Settings;
