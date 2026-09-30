import type { FC } from 'react';
import { DOC_STATES } from '../../types/pipeline';
import { type DocRecord, emptyDocRecord } from '../../types/documents';
import { IconCheck, IconX, IconDownload, IconFile } from '../icons/icon';

interface DocChipsProps {
  need: string[];
  records: Record<string, DocRecord>;
  driveLink?: string;
  onSetStatus: (name: string, status: string) => void;
}

export const DocChips: FC<DocChipsProps> = ({ need, records, driveLink, onSetStatus }) => {
  const inHandCount = need.filter((n) => ['received', 'sent'].includes((records[n] || emptyDocRecord()).st)).length;

  return (
    <div>
      <div className="docCount mono">{inHandCount} / {need.length} received</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {need.map((n) => {
          const r = records[n] || emptyDocRecord();
          const ds = DOC_STATES.find((z) => z.id === r.st) || DOC_STATES[0];
          const got = r.st === 'received' || r.st === 'sent';
          return (
            <span key={n} className="docItem" style={{ borderColor: ds.c + '44' }}>
              <button className="docName" title={r.src ? `${ds.n} · ${r.src}` : ds.n} style={{ color: ds.c }}>{n}</button>
              <button className={`tick${got ? ' on' : ''}`} title="Mark received" aria-label="Mark received" onClick={() => onSetStatus(n, 'received')}><IconCheck /></button>
              <button className={`cross${r.st === 'query' ? ' on' : ''}`} title="Mark queried" aria-label="Mark queried" onClick={() => onSetStatus(n, 'query')}><IconX /></button>
              <button className={`dlBtn${r.link ? ' has' : ''}`} title={r.link ? 'Download / open this file' : 'No file linked yet'} aria-label={r.link ? 'Download / open this file' : 'No file linked yet'}><IconDownload /></button>
            </span>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 7, marginTop: 9, flexWrap: 'wrap' }}>
        <button className="btn gh" style={{ fontSize: 11 }}><IconDownload />Download received ({inHandCount})</button>
        <button className="btn gh" style={{ fontSize: 11 }}><IconFile />Document list (CSV)</button>
        {driveLink && <a className="btn gh" href={driveLink} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, textDecoration: 'none' }}>Drive folder ↗</a>}
      </div>
    </div>
  );
};
