import { useCallback, useState, type FC } from 'react';
import { errorMessage } from '../../lib/api';
import { localIsoDate } from '../../lib/date';
import { fullDate, isStale, POLICY_KINDS, ruleLines, type LenderPolicy } from '../../lib/lenderPolicy';
import { useDeleteLenderPolicy } from '../../lib/mutations';
import { useLenderPolicies, useProducts, type ApiLender } from '../../lib/queries';
import { PolicyModal } from './PolicyModal';

/** What this lender says it will fund. Everyone reads it; admins change it. */
export const PoliciesPanel: FC<{ lender: ApiLender; isAdmin: boolean }> = ({ lender, isAdmin }) => {
  const policiesQ = useLenderPolicies();
  const productsQ = useProducts();
  const remove = useDeleteLenderPolicy();
  const [editing, setEditing] = useState<{ policy?: LenderPolicy } | null>(null);
  const close = useCallback(() => setEditing(null), []);
  const [today] = useState(() => localIsoDate());
  const list = (policiesQ.data ?? []).filter((p) => p.lenderId === lender.id);
  const covers = (p: LenderPolicy) => p.productIds.map((id) => productsQ.data?.find((x) => x.id === id)?.name).filter(Boolean).join(', ');

  return (
    <div className="panel">
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        Policies
        {isAdmin && policiesQ.data && <button type="button" className="btn gh" style={{ marginLeft: 'auto' }} onClick={() => setEditing({})}>Add a policy</button>}
      </h3>
      {policiesQ.isError ? (
        <div className="empty" style={{ color: 'var(--red)' }}>Couldn't load the policies: {errorMessage(policiesQ.error)} <button type="button" className="btn gh" onClick={() => policiesQ.refetch()}>Retry</button></div>
      ) : policiesQ.isPending ? <div className="empty">Loading…</div>
        : !list.length ? <div className="empty">No policy on file. {isAdmin ? 'Add what this lender funds and Lender match will check customers against it.' : 'An admin can add one.'}</div>
          : list.map((p) => (
            <section className="polCard" key={p.id}>
              <header>
                <b>{p.name}</b>
                <span className="recTag">{POLICY_KINDS.find(([k]) => k === p.kind)?.[1]}</span>
                {isAdmin && (
                  <span className="debtAct" style={{ marginLeft: 'auto' }}>
                    <button type="button" className="btn gh" aria-label={`Edit ${p.name}`} onClick={() => setEditing({ policy: p })}>Edit</button>
                    <button type="button" className="btn gh" aria-label={`Remove ${p.name}`} disabled={remove.isPending} onClick={() => { if (window.confirm(`Remove the policy “${p.name}” from ${lender.name}?`)) remove.mutate(p.id); }}>Remove</button>
                  </span>
                )}
              </header>
              <p className={isStale(p.policyDate, today) ? 'polOld' : undefined}>
                As of {fullDate(p.policyDate)}{p.source ? `, ${p.source}` : ''}{isStale(p.policyDate, today) ? '. Over 180 days old, check it with the lender' : ''}
              </p>
              {covers(p) && <p>Covers {covers(p)}</p>}
              <dl>{ruleLines(p.criteria).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              {p.notes && <p style={{ whiteSpace: 'pre-wrap' }}>{p.notes}</p>}
            </section>
          ))}
      {editing && <PolicyModal lender={lender} policy={editing.policy} products={productsQ.data ?? []} onClose={close} />}
    </div>
  );
};
