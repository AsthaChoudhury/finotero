import type { FC } from 'react';
import { bankFinance, growthRate, signals, type CreditFile, type Signal } from '../../lib/creditRead';
import { BASES, fmtAmount, fmtValue, fyLabel, type Financials } from '../../lib/financials';
import { costOfDebt, judge, type NormKey, type Tone } from '../../lib/ratioSheet';
import { YearBars, type Series } from '../customers/record/Charts';

type N = number | null;
const pct = (v: N) => (v == null ? '—' : `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(1)}%`);
const days = (v: N) => (v == null ? '—' : `${Math.round(v)} d`);

const WORD: Record<Tone, string> = { bad: 'Concern', warn: 'Watch', ok: 'Strength' };
export const SignalList: FC<{ list: Signal[] }> = ({ list }) => (
  <ul className="finList">
    {list.map((s) => (
      <li key={s.text}><i className={s.tone}>{WORD[s.tone]}</i><b>{s.text}</b>{s.ask && <span>A lender will ask for: {s.ask}</span>}</li>
    ))}
  </ul>
);

const Tile: FC<{ label: string; value: string; note?: string; tone?: Tone | null }> = ({ label, value, note, tone }) => (
  <div><span>{label}</span><b className={tone ? `tone-${tone}` : undefined}>{value}</b>{note && <em>{note}</em>}</div>
);

/** What a bank would permit against the latest balance sheet. */
const BankTable: FC<{ fin: Financials }> = ({ fin }) => {
  const b = bankFinance(fin);
  if (!b) return <div className="empty">Needs receivables, and trade payables or other current liabilities.</div>;
  const amt = (v: N) => fmtAmount(v, fin.scale);
  const over = b.headroom != null && b.headroom < 0;
  const rows: [string, string, boolean?, Tone?][] = [
    ['Current assets', amt(b.assets)], ['Less: current liabilities other than bank borrowings', amt(b.otherLiabilities)], ['Working-capital gap', amt(b.gap)],
    ['Borrower margin, 25% of current assets', amt(b.margin)], ['Permitted bank finance, Method II', amt(b.method2), true], ['Method I, for comparison', amt(b.method1)],
  ];
  if (b.shortTerm != null) rows.push(['Short-term borrowings today', amt(b.shortTerm)]);
  if (b.headroom != null) rows.push([over ? 'Drawn above permitted finance' : 'Headroom', amt(Math.abs(b.headroom)), true, over ? 'bad' : 'ok']);
  return (
    <div className="debtTable">
      <table className="anlT">
        <tbody>{rows.map(([label, value, strong, tone]) => <tr key={label} className={strong ? 'tot' : undefined}><td>{label}</td><td className={`mono ${tone ? `tone-${tone}` : ''}`}>{value}</td></tr>)}</tbody>
      </table>
      <p className="ratioFoot">Short-term borrowings can include current maturities of term loans, so headroom is indicative.</p>
    </div>
  );
};

interface Props { file: CreditFile; fin: Financials; live: number; lenderFiles: number; disbursed: number }

/** The latest year as a banker, an investor, an accountant and we would read it. */
export const KeyNumbers: FC<Props> = ({ file, fin, live, lenderFiles, disbursed }) => {
  if (!fin.latest) return <div className="panel"><div className="empty">Only projections are on file. Add an actual year to see the key numbers.</div></div>;
  const { row: r, year } = fin.latest;
  const { family } = file.type;
  const lender = family === 'nbfc';
  const before = fin.actual.find((p) => p.year.year === year.year - 1)?.row;
  const amt = (v: N) => fmtAmount(v, fin.scale);
  const x = (v: N) => fmtValue(v, 'x', fin.scale);
  const tone = (key: NormKey, v: N) => judge(key, v, family);
  const loss = (v: N): Tone | null => (v != null && v < 0 ? 'bad' : null);
  const growth = growthRate(fin);
  const bank = bankFinance(fin);
  const found = signals(fin, family);
  const worth = r.nw != null && before?.nw != null && before.nw > 0 ? r.nw / before.nw - 1 : null;
  const cost = costOfDebt(fin);

  const views: [string, string, [string, string, (Tone | null)?][]][] = [
    ['Banker', 'can it service more debt?', lender
      ? [['Debt / equity', x(r.de), tone('de', r.de)], ['Return on assets', pct(r.roa), tone('roa', r.roa)], ['Cost of funds', pct(cost), tone('cof', cost)]]
      : [['Interest cover', x(r.icr), tone('icr', r.icr)], ['DSCR', x(r.dscr), tone('dscr', r.dscr)], ['TOL / TNW', x(r.tol), tone('tol', r.tol)],
        ['Tandon headroom', amt(bank?.headroom ?? null), bank?.headroom == null ? null : bank.headroom < 0 ? 'bad' : 'ok']]],
    ['Investor', 'is it growing profitably?', [[`Growth a year${growth ? `, ${growth.years} yr` : ''}`, pct(growth?.rate ?? null), growth && growth.rate < 0 ? 'bad' : null],
      ['Operating EBITDA margin', pct(r.ebM), tone('ebM', r.ebM)], ['Return on equity', pct(r.roe), tone('roe', r.roe)], ['Net worth change', pct(worth), loss(worth)]]],
    ['Accountant', 'where is the cash tied up?', lender
      ? [['Finance cost', amt(year.figures.financeCost ?? null)], ['Cash and bank', amt(r.cash)]]
      : [['Debtor days', days(r.dso), tone('dso', r.dso)], ['Inventory days', days(r.dio), tone('dio', r.dio)], ['Creditor days', days(r.dpo)], ['Cost of debt', pct(cost)]]],
    ['Finotero', 'what can we place?', [['Open ask', fmtAmount(file.ask.amount, 'auto')], ['Live lender files', `${live} of ${lenderFiles}`],
      ['Sanctioned', file.files.sanctioned ? fmtAmount(file.files.sanctioned, 'auto') : '—'], ['Disbursed', disbursed ? fmtAmount(disbursed, 'auto') : '—']]],
  ];

  const actual = fin.actual.slice(-6);
  const labels = actual.map(({ year: y }) => `${fyLabel(y.year)}${y.basis === 'PROVISIONAL' ? ' (P)' : ''}`);
  const times = fin.scale === 'L' ? 100 : 1;
  const series = (name: string, key: 'revenue' | 'opEbitda' | 'pat' | 'dso' | 'dio' | 'dpo', color: string, by = 1): Series =>
    ({ name, color, values: actual.map(({ row }) => (row[key] == null ? null : row[key] * by)) });
  const ratioTile = (label: string, key: NormKey, v: N, note: string) => <Tile label={label} value={x(v)} note={note} tone={tone(key, v)} />;

  return (
    <>
      <div className="panel">
        <h3>Key numbers</h3>
        <p className="finHint">Latest year <b>{fyLabel(year.year)}</b> · {BASES[year.basis][0]}{year.source && `, ${year.source}`}</p>
        <div className="lendGlance">
          <Tile label="Turnover" value={amt(r.revenue)} note={r.revG == null ? '' : `${r.revG >= 0 ? '+' : ''}${pct(r.revG)} on ${fyLabel(year.year - 1)}`} />
          <Tile label="Operating EBITDA" value={amt(r.opEbitda)} note={r.ebM == null ? '' : `${pct(r.ebM)} margin`} tone={loss(r.opEbitda)} />
          <Tile label="PAT" value={amt(r.pat)} note={r.patM == null ? '' : `${pct(r.patM)} of turnover`} tone={loss(r.pat)} />
          <Tile label="Net worth" value={amt(r.nw)} note={r.nw != null && before?.nw != null ? `${r.nw >= before.nw ? 'up' : 'down'} from ${amt(before.nw)}` : ''} tone={loss(r.nw)} />
          {ratioTile('Debt / equity', 'de', r.de, r.debt == null ? '' : `debt ${amt(r.debt)}`)}
          {lender ? <Tile label="Return on assets" value={pct(r.roa)} note="PAT ÷ total assets" tone={tone('roa', r.roa)} /> : (
            <>
              {ratioTile('Interest cover', 'icr', r.icr, 'operating EBITDA ÷ finance cost')}
              {ratioTile('Current ratio', 'cr', r.cr, 'current assets ÷ current liabilities')}
              {family !== 'realty' && <Tile label="Cash cycle" value={days(r.ccc)} note={`debtors ${days(r.dso)} · stock ${days(r.dio)} · creditors ${days(r.dpo)}`} tone={tone('ccc', r.ccc)} />}
            </>
          )}
        </div>
      </div>

      <div className="panel">
        <h3>Four ways to read it</h3>
        <div className="lenses">
          {views.map(([who, question, lines]) => (
            <section key={who}>
              <h4>{who}<span>{question}</span></h4>
              <dl>{lines.map(([label, value, t]) => <div key={label}><dt>{label}</dt><dd className={t ? `tone-${t}` : undefined}>{value}</dd></div>)}</dl>
            </section>
          ))}
        </div>
      </div>

      <div className="anlTwo">
        {!lender && family !== 'realty' && <div className="panel"><h3>What the banker will compute</h3><BankTable fin={fin} /></div>}
        <div className="panel">
          <h3>What stands out</h3>
          {found.length ? <SignalList list={found} /> : <div className="empty">Nothing stands out on these figures.</div>}
        </div>
      </div>

      {actual.length > 1 && (
        <div className="panel">
          <h3>Trend</h3>
          <div className="charts">
            <YearBars
              title={`Turnover, operating EBITDA and PAT (${fin.scale === 'L' ? '₹ lakh' : '₹ crore'})`} labels={labels}
              axis={(v) => v.toLocaleString('en-IN')} format={(v) => fmtAmount(v / times, fin.scale)}
              series={[series('Turnover', 'revenue', 'var(--ch1)', times), series('Operating EBITDA', 'opEbitda', 'var(--ch2)', times), series('PAT', 'pat', 'var(--ch3)', times)]}
            />
            {!lender && family !== 'realty' && (
              <YearBars
                title="Working-capital cycle (days)" labels={labels} axis={(v) => String(v)} format={(v) => `${Math.round(v)} days`}
                series={[series('Debtor days', 'dso', 'var(--ch1)'), series('Inventory days', 'dio', 'var(--ch2)'), series('Creditor days', 'dpo', 'var(--ch3)')]}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
};
