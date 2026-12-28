import type { FC } from 'react';
import { creditNote } from '../../lib/creditRead';
import { askText, creditNoteText, missingDocs, noteTable, nothingFound, type NoteParts } from '../../lib/creditDocs';
import { showToast } from '../shared/Toast';

const Nothing: FC<{ text?: string }> = ({ text = 'Nothing on file.' }) => <div className="empty">{text}</div>;

/** A draft appraisal note from everything on file. */
export const CreditNotePanel: FC<NoteParts & { onPdf: () => void }> = ({ file, info, onPdf }) => {
  const note = creditNote(file);
  const figures = noteTable(file.fin, file.type);
  const missing = missingDocs(file.pendingDocs);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(creditNoteText({ file, info }, note));
      showToast('Credit note copied');
    } catch {
      showToast('This browser did not allow copying');
    }
  };
  return (
    <div className="panel">
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        Credit note
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button type="button" className="btn gh" style={{ fontSize: 11 }} onClick={copy}>Copy as text</button>
          <button type="button" className="btn gh" style={{ fontSize: 11 }} onClick={onPdf}>Preview PDF</button>
        </span>
      </h3>
      <p className="finHint">
        {askText(file)} · Confidence <b className={`tone-${{ High: 'ok', Medium: 'warn', Low: 'bad' }[note.confidence]}`}>{note.confidence}</b>: {note.reasons.join(', ')}.
        {' '}A draft from what is on file; check it before it goes to a lender. It does not name other lenders.
      </p>
      <div className="noteBody">
        <section>
          <h4>Business</h4>
          <dl>
            {[['Business', info.type.id ? info.type.name : 'type not chosen yet'], ['Constitution', info.entity], ...info.facts].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </section>
        <section className="wide">
          <h4>Key numbers</h4>
          {figures ? (
            <div className="debtTable">
              <table className="anlT">
                <thead><tr><th>₹ crore unless marked</th>{figures.heads.map(([fy, basis]) => <th key={fy}>{fy}<div className="finBasis">{basis}</div></th>)}</tr></thead>
                <tbody>{figures.rows.map((r) => <tr key={r.label}><td>{r.label}</td>{r.values.map((v, i) => <td key={figures.heads[i][0]} className="mono">{v}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : <Nothing />}
        </section>
        <section>
          <h4>Strengths</h4>
          {note.strengths.length ? <ul className="finList">{note.strengths.map((s) => <li key={s}>{s}</li>)}</ul> : <Nothing text={nothingFound(file)} />}
        </section>
        <section>
          <h4>Risks and red flags</h4>
          {note.risks.length ? <ul className="finList">{note.risks.map((r) => <li key={r.text}><i className={r.tone}>{r.tone === 'bad' ? 'Concern' : 'Watch'}</i>{r.text}<span>from the {r.source}</span></li>)}</ul> : <Nothing text={nothingFound(file)} />}
        </section>
        <section>
          <h4>Suggested structure, for discussion</h4>
          {note.structure.length ? <ul className="finList">{note.structure.map((s) => <li key={s}>{s}</li>)}</ul> : <Nothing text={nothingFound(file)} />}
        </section>
        <section>
          <h4>Documents pending</h4>
          {missing.length ? <ul className="finList">{missing.map((d) => <li key={d}>{d}</li>)}</ul> : <div className="empty">None on the checklist.</div>}
        </section>
      </div>
    </div>
  );
};
