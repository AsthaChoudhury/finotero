import { useState, type FC } from 'react';
import { errorMessage } from '../../../lib/api';
import {
  canStartFile, loggedProspect, PROSPECT_KINDS, PROSPECT_NAME_MAX, PROSPECT_NOTE_MAX, prospectProblem, type ProspectKind,
} from '../../../lib/companyNames';
import { dealBlock } from '../../../lib/customerHeader';
import { useAddProspect, useDeleteProspect, useUpdateProspect } from '../../../lib/mutations';
import {
  useCompanyProspects, type ApiApplication, type ApiCompany, type ApiCompanyProspect, type ApiDeal, type ApiLender, type ApiProduct,
} from '../../../lib/queries';
import { isSettled } from '../../../types/pipeline';
import { IconX } from '../../icons/icon';
import { showToast } from '../../shared/Toast';
import { LogFileModal } from '../LogFileModal';
import { DealPicker } from './DealPicker';

interface Props {
  company: ApiCompany;
  deals: ApiDeal[];
  dealApps: Record<string, ApiApplication[]>;
  lenders: ApiLender[];
  products: ApiProduct[];
  isAdmin: boolean;
  currentUserId: string | undefined;
  canEdit: boolean;
}

/** Names someone might approach later. Starting a lender file takes the name off the list. */
export const ProspectsList: FC<Props> = ({ company, deals, dealApps, lenders, products, isAdmin, currentUserId, canEdit }) => {
  const listQ = useCompanyProspects(company.id);
  const add = useAddProspect(company.id);
  const update = useUpdateProspect(company.id);
  const remove = useDeleteProspect(company.id);
  const [name, setName] = useState('');
  const [starting, setStarting] = useState<{ prospect: ApiCompanyProspect; dealId: string | null } | null>(null);

  const list = listQ.data ?? [];
  const busy = update.isPending || remove.isPending;
  const appsOf = (d: ApiDeal) => dealApps[d.id] ?? [];
  const blockOf = (d: ApiDeal) => dealBlock('add', d, appsOf(d), isAdmin || (!!currentUserId && d.assignedToId === currentUserId));
  const canStart = deals.some((d) => !blockOf(d));
  const deal = deals.find((d) => d.id === starting?.dealId);

  const onAdd = () => {
    const problem = prospectProblem(name, list, deals.flatMap(appsOf));
    if (problem) { showToast(problem); return; }
    add.mutate({ name: name.trim(), kind: null, note: null }, { onSuccess: () => setName('') });
  };
  const onLogged = (prospect: ApiCompanyProspect, logged: string[]) => {
    if (loggedProspect(prospect.name, logged) || window.confirm(`Take ${prospect.name} off the possible list?`)) remove.mutate(prospect.id);
  };

  return (
    <section className="pros" aria-label="Possible lenders, investors and buyers">
      <h4>Possible lenders, investors &amp; buyers <span>not approached yet</span></h4>
      {listQ.isPending && <div className="lendMut">Loading…</div>}
      {listQ.isError && !listQ.data && (
        <div className="lendMut" style={{ color: 'var(--red)' }}>
          Couldn't load this list: {errorMessage(listQ.error)}{' '}
          <button type="button" className="btn gh" onClick={() => listQ.refetch()}>Retry</button>
        </div>
      )}
      {listQ.data && !list.length && <div className="lendMut">None noted yet.</div>}
      {list.map((p) => (
        <div key={p.id} className="prosRow">
          <b>{p.name}</b>
          {canEdit ? (
            <>
              <select
                className="q" aria-label={`Type of ${p.name}`} value={p.kind ?? ''} disabled={busy}
                onChange={(e) => update.mutate({ ...p, kind: (e.target.value || null) as ProspectKind | null })}
              >
                <option value="">Type?</option>
                {Object.entries(PROSPECT_KINDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
              <input
                key={p.note ?? ''} className="qin" defaultValue={p.note ?? ''} maxLength={PROSPECT_NOTE_MAX} readOnly={busy}
                aria-label={`Note on ${p.name}`} placeholder="add a note"
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                onBlur={(e) => {
                  const note = e.target.value.trim() || null;
                  if (note !== p.note) update.mutate({ ...p, note });
                }}
              />
              {canStartFile(p) && (
                <button
                  type="button" className="btn gh" disabled={!canStart || busy}
                  title={canStart ? undefined : deals.length ? 'No deal you can do this on' : 'Add a deal first'}
                  onClick={() => setStarting({ prospect: p, dealId: deals.length === 1 ? deals[0].id : null })}
                >Start lender file</button>
              )}
              <button type="button" className="btn gh" aria-label={`Remove ${p.name}`} disabled={busy} onClick={() => remove.mutate(p.id)}><IconX /></button>
            </>
          ) : (
            <span>{[p.kind && PROSPECT_KINDS[p.kind], p.note].filter(Boolean).join(' · ')}</span>
          )}
        </div>
      ))}
      {canEdit && (
        <form className="prosAdd" onSubmit={(e) => { e.preventDefault(); if (!add.isPending) onAdd(); }}>
          <input
            value={name} maxLength={PROSPECT_NAME_MAX} readOnly={add.isPending} onChange={(e) => setName(e.target.value)}
            aria-label="Possible lender, investor or buyer" placeholder="Add a possible lender, investor or buyer"
          />
          <button type="submit" className="btn gh" disabled={!name.trim() || add.isPending}>Add</button>
        </form>
      )}

      {starting && !deal && (
        <DealPicker
          title={`Start lender file · ${starting.prospect.name}`} onClose={() => setStarting(null)}
          onPick={(d) => setStarting({ ...starting, dealId: d.id })}
          choices={deals.map((d) => ({
            deal: d, label: products.find((p) => p.id === d.productId)?.name || 'Deal', block: blockOf(d),
            live: appsOf(d).filter((a) => !isSettled(a.status)).length,
          }))}
        />
      )}
      {starting && deal && (
        <LogFileModal
          deal={deal} companyName={company.name} applications={appsOf(deal)} lenders={lenders} products={products} isAdmin={isAdmin}
          initialLender={starting.prospect.name} onLogged={(names) => onLogged(starting.prospect, names)} onClose={() => setStarting(null)}
        />
      )}
    </section>
  );
};
