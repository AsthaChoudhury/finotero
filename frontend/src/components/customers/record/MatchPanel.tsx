import { useMemo, useState, type FC } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../../../lib/api';
import { businessType } from '../../../lib/businessTypes';
import { localIsoDate } from '../../../lib/date';
import type { Financials } from '../../../lib/financials';
import { eligibility, gapPlan, matchLenders, toConfirm, type Facts, type LenderMatch, type MatchGroup, type PolicyFit } from '../../../lib/lenderMatch';
import { fullDate, rupees } from '../../../lib/lenderPolicy';
import { useLenderEvidence, useLenderPolicies, type ApiApplication, type ApiCompany, type ApiDeal, type ApiLender, type ApiProduct } from '../../../lib/queries';
import type { RecordTab } from '../../../lib/recordTabs';
import { isSettled } from '../../../types/pipeline';
import { InvestorMatch } from './InvestorMatch';

interface Props {
  company: ApiCompany;
  deals: ApiDeal[];
  applications: ApiApplication[];
  lenders: ApiLender[];
  products: ApiProduct[];
  /** Undefined until the yearly figures have loaded. */
  fin: Financials | undefined;
  emi: number | null;
  /** Set when the figures or the debt schedule could not be read. */
  inputError: unknown;
  onRetry: () => void;
  onTab: (tab: RecordTab) => void;
}

const GROUPS: [MatchGroup, string, string][] = [
  ['best', 'Best bets', 'Good signs in past files or policy. Call these first.'],
  ['worth', 'Worth a try', 'Some good signs, not strong ones.'],
  ['inPlay', 'Already in play', 'This customer already has a file here.'],
  ['ruledOut', 'Ruled out', 'Declined this customer in the last 12 months, does not fund the industry, or its policy leaves the customer out.'],
  ['weak', 'Weak', 'Past files or policy count against it.'],
  ['parked', 'Customer walked away', 'The customer dropped a file here before. Ask before going back.'],
  ['noSignal', 'Nothing to go on', 'Too little in past files or policy to rank these.'],
];
const TONE: Record<string, string> = { Strong: 'ok', Possible: 'ok', Stretch: 'warn', Unlikely: 'bad', Excluded: 'bad', pass: 'ok', near: 'warn', fail: 'bad' };
const STATUS = { pass: 'Meets', near: 'Close', fail: 'Misses', unknown: 'Not on file' };
const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

const Fit: FC<{ fit: PolicyFit; facts: Facts; terms: { rate: number | null; months: number | null } }> = ({ fit, facts, terms }) => {
  const { policy, checks, band, stale } = fit;
  const { methods, lowest } = eligibility(policy, facts, terms);
  const confirm = toConfirm(policy.criteria);
  return (
    <section className="matchFit">
      <h5>{policy.name} <i className={TONE[band]}>{band}</i></h5>
      <p className={stale ? 'polOld' : undefined}>Policy as of {fullDate(policy.policyDate)}{stale ? ', over 180 days old. Check it with the lender' : ''}</p>
      {checks.length > 0 && (
        <div className="matchScroll">
          <table>
            <thead><tr><th>Check</th><th>Customer</th><th>Lender wants</th><th>Result</th></tr></thead>
            <tbody>
              {checks.map((c) => (
                <tr key={c.key}>
                  <td>{c.label}</td><td>{c.customer ?? '—'}</td><td>{c.rule}</td>
                  <td><i className={TONE[c.status]}>{STATUS[c.status]}</i>{c.fix && <small>{c.fix}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {confirm.length > 0 && <p><b>Confirm by hand:</b> {confirm.map(([k, v]) => `${k}: ${v}`).join('. ')}</p>}
      {methods.length > 0 && (
        <>
          <p><b>{lowest ? `Up to about ${rupees(lowest.amount!)}` : 'Loan size can’t be worked out yet'}</b>{lowest ? `, set by the ${lowest.name.toLowerCase()}.` : '.'}{lowest && methods.some((m) => m.amount == null) ? ' Methods with missing figures could lower it.' : ''}</p>
          <ul>
            {methods.map((m) => (
              <li key={m.name}>{m.name}: {m.amount != null ? rupees(m.amount) : `needs ${m.needs.join(', ')}`}<small>{m.how}{m.thumb ? ' A rule of thumb, not this lender’s own rule.' : ''}</small></li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

const Row: FC<{ m: LenderMatch; facts: Facts; terms: { rate: number | null; months: number | null } }> = ({ m, facts, terms }) => {
  const lines: [string, string[]][] = [['For', m.good], ['Watch', m.watch], ['Also', m.notes]];
  const first = m.ruledOut ?? m.good[0] ?? m.watch[0] ?? m.notes[0];
  return (
    <details className="matchRow">
      <summary>
        <b>{m.name}</b>
        {m.fits[0] && <i className={TONE[m.fits[0].band]}>Policy: {m.fits[0].band.toLowerCase()}</i>}
        {m.points !== 0 && !m.ruledOut && <span className="mono">{signed(m.points)}</span>}
        {first && <em>{first}</em>}
      </summary>
      <div className="matchBody">
        {m.ruledOut && <p><b>Ruled out:</b> {m.ruledOut}</p>}
        {lines.map(([label, items]) => items.length > 0 && <div key={label}><b>{label}</b><ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul></div>)}
        {m.math.length > 0 && !m.ruledOut && <div><b>How the points add up</b><ul>{m.math.map((p, i) => <li key={i}><span className="mono">{signed(p.points)}</span> {p.text}</li>)}</ul></div>}
        {m.fits.map((f) => <Fit key={f.policy.id} fit={f} facts={facts} terms={terms} />)}
        {!m.fits.length && <p>No policy on file for this lender.</p>}
        <Link to={`/lenders/${encodeURIComponent(m.name)}`}>Open {m.name}</Link>
      </div>
    </details>
  );
};

const positive = (typed: string, max: number) => { const v = Number(typed); return typed.trim() && Number.isFinite(v) && v >= 0 && v <= max ? v : null; };

/** Which lenders to call for a deal, from past files and lender policies. */
export const MatchPanel: FC<Props> = ({ company, deals, applications, lenders, products, fin, emi, inputError, onRetry, onTab }) => {
  const policiesQ = useLenderPolicies();
  const evidenceQ = useLenderEvidence(company.id);
  const [today] = useState(() => localIsoDate());
  const [dealId, setDealId] = useState<string | null>(null);
  const [rate, setRate] = useState('');
  const [months, setMonths] = useState('');

  const ordered = useMemo(() => {
    const open = (d: ApiDeal) => { const own = applications.filter((a) => a.dealId === d.id); return !own.length || own.some((a) => !isSettled(a.status)); };
    return [...deals].sort((a, b) => Number(open(b)) - Number(open(a)) || b.createdAt.localeCompare(a.createdAt));
  }, [deals, applications]);
  const deal = ordered.find((d) => d.id === dealId) ?? ordered[0];

  const facts = useMemo((): Facts => {
    const onFiles = applications.filter((a) => a.dealId === deal?.id).flatMap((a) => a.productId ?? []);
    return {
      fin, family: businessType(company.businessType).family, entityType: company.entityType, establishedYear: company.establishedYear, creditRating: company.creditRating,
      ask: deal?.amountRequested ?? null, productIds: deal?.productId ? [deal.productId] : [...new Set(onFiles)],
      productName: (id) => products.find((p) => p.id === id)?.name ?? '', emi, today,
    };
  }, [applications, company, deal, emi, fin, products, today]);
  const groups = useMemo(
    () => (policiesQ.data && evidenceQ.data ? matchLenders(lenders, policiesQ.data, evidenceQ.data, facts) : null),
    [lenders, policiesQ.data, evidenceQ.data, facts],
  );

  const failed = policiesQ.error ?? evidenceQ.error ?? inputError;
  if (failed) {
    return (
      <div className="panel"><h3>Lender match</h3>
        <div className="empty" style={{ color: 'var(--red)' }}>
          Couldn't load the match: {errorMessage(failed)}{' '}
          <button type="button" className="btn gh" onClick={() => { if (policiesQ.isError) policiesQ.refetch(); if (evidenceQ.isError) evidenceQ.refetch(); if (inputError) onRetry(); }}>Retry</button>
        </div>
      </div>
    );
  }
  if (!groups || !fin) return <div className="panel"><h3>Lender match</h3><div className="empty">Loading…</div></div>;

  const dealName = (d: ApiDeal) => `${products.find((p) => p.id === d.productId)?.name ?? 'Deal'}, ${d.amountRequested ? rupees(d.amountRequested) : 'no amount'}, added ${fullDate(d.createdAt.slice(0, 10))}`;
  const missing: [string, RecordTab][] = [
    ...(facts.family === 'other' ? [['type of business', 'financials'] as [string, RecordTab]] : []),
    ...(!fin.latest ? [['yearly figures', 'financials'] as [string, RecordTab]] : []),
    ...(facts.ask == null ? [['amount asked for', 'details'] as [string, RecordTab]] : []),
    ...(!facts.productIds.length ? [['product', 'details'] as [string, RecordTab]] : []),
    ...(facts.establishedYear == null ? [['year established', 'details'] as [string, RecordTab]] : []),
  ];
  const terms = { rate: positive(rate, 100), months: positive(months, 600) || null };
  const gaps = gapPlan([...groups.best, ...groups.worth, ...groups.noSignal, ...groups.weak]);
  const hasTerm = policiesQ.data?.some((p) => p.kind === 'TERM');

  return (
    <>
      <div className="panel">
        <h3>Lender match</h3>
        <p className="finHint">Ranked from past files and lender policies. Points put calls in order; they are not a chance of approval.</p>
        <div className="matchAsk">
          {ordered.length > 1 ? (
            <label><span className="lbl">For which deal</span>
              <select className="q" value={deal?.id} onChange={(e) => setDealId(e.target.value)}>{ordered.map((d) => <option key={d.id} value={d.id}>{dealName(d)}</option>)}</select>
            </label>
          ) : <span>{deal ? dealName(deal) : 'No deal yet'}</span>}
          {hasTerm && (
            <>
              <label><span className="lbl">Rate for term loans (% a year)</span><input type="number" min={0} max={100} step="any" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
              <label><span className="lbl">Tenor (months)</span><input type="number" min={1} max={600} step={1} value={months} onChange={(e) => setMonths(e.target.value)} /></label>
            </>
          )}
        </div>
        {missing.length > 0 && (
          <p className="debtSoon">Not on file, so not checked:{' '}
            {missing.map(([label, tab], i) => <span key={label}>{i > 0 && ', '}<button type="button" className="heroLink" onClick={() => onTab(tab)}>{label}</button></span>)}
          </p>
        )}
        {!policiesQ.data?.length && <p className="finHint">No lender policies are on file yet, so this uses past files only. Admins add policies on each lender's page.</p>}
      </div>
      {gaps.length > 0 && (
        <div className="panel">
          <h3>What would open more lenders</h3>
          <ul className="finList">{gaps.map((g) => <li key={`${g.label}|${g.fix}`}><b>{g.label}:</b> {g.fix}<span>{g.lenders.join(', ')}</span></li>)}</ul>
        </div>
      )}
      {GROUPS.map(([key, title, hint]) => {
        const list = groups[key];
        if (!list.length) return null;
        const rows = <div className="matchList">{list.map((m) => <Row key={m.lenderId} m={m} facts={facts} terms={terms} />)}</div>;
        return (
          <div className="panel" key={key}>
            <h3>{title} <span className="matchCount">{list.length}</span></h3>
            <p className="finHint">{hint}</p>
            {key === 'noSignal' && list.length > 6 ? <details className="matchAll"><summary>Show all {list.length}</summary>{rows}</details> : rows}
          </div>
        );
      })}
      <InvestorMatch ask={facts.ask} family={facts.family} />
    </>
  );
};
