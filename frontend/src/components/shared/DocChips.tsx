import type { FC } from 'react';
import { DOC_STATES, fmtD } from '../../types/pipeline';
import { type DocRecord, emptyDocRecord } from '../../types/documents';
import { IconCheck, IconX, IconDownload, IconFile } from '../icons/icon';
import { downloadCsv, toCsv } from '../../lib/csv';
import { localIsoDate } from '../../lib/date';
import { showToast } from './Toast';

export interface DocCategoryGroup {
  category: string;
  names: string[];
}

interface DocChipsProps {
  need: string[];
  records: Record<string, DocRecord>;
  categories?: DocCategoryGroup[];
  entityLabel?: string;
  beforeLogin?: boolean;
  later?: number;
  earlyCount?: number;
  driveLink?: string | null;
  listName?: string;
  disabled?: boolean;
  onSetStatus: (name: string, status: string) => void;
  onOpenDoc?: (name: string) => void;
}

const openFile = (link: string) => window.open(link, '_blank', 'noopener,noreferrer');

export const DocChips: FC<DocChipsProps> = ({
  need,
  records,
  categories,
  entityLabel,
  beforeLogin,
  later = 0,
  earlyCount = 0,
  driveLink,
  listName = 'documents',
  disabled,
  onSetStatus,
  onOpenDoc,
}) => {
  const inHandCount = need.filter((n) => ['received', 'sent'].includes((records[n] || emptyDocRecord()).st)).length;
  const stateName = (st: string) => (DOC_STATES.find((z) => z.id === st) || DOC_STATES[0]).n;

  const exportList = () => {
    const rows = need.map((n) => {
      const r = records[n] || emptyDocRecord();
      return [n, stateName(r.st), r.src, r.at ? fmtD(r.at) : '', r.link];
    });
    const today = localIsoDate();
    downloadCsv(
      `${listName.replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'documents'}-${today}.csv`,
      toCsv(['Document', 'Status', 'Source', 'Updated', 'File link'], rows),
    );
    showToast('Document list downloaded');
  };

  const downloadReceived = () => {
    const links = need
      .filter((n) => ['received', 'sent'].includes((records[n] || emptyDocRecord()).st))
      .map((n) => ({ name: n, link: (records[n] || emptyDocRecord()).link }))
      .filter((x) => /^https?:\/\//i.test(x.link));
    if (!links.length) {
      showToast('None of the received documents has a file link yet');
      return;
    }
    links.slice(0, 8).forEach((x) => openFile(x.link));
    showToast(`Opened ${Math.min(links.length, 8)} file${links.length === 1 ? '' : 's'}${links.length > 8 ? ' (first 8)' : ''}`);
  };

  const renderChip = (n: string) => {
    const r = records[n] || emptyDocRecord();
    const ds = DOC_STATES.find((z) => z.id === r.st) || DOC_STATES[0];
    const got = r.st === 'received' || r.st === 'sent';
    const hasLink = /^https?:\/\//i.test(r.link);
    const fileTitle = hasLink ? `Open ${n}` : 'No file linked yet — open document details to add a link';
    return (
      <span key={n} className={`docItem docSt-${ds.id}`}>
        <button
          type="button"
          className={`docName${hasLink ? ' has' : ''}`}
          title={`${n} · ${ds.n}${r.src ? ` · ${r.src}` : ''}`}
          onClick={() => {
            if (onOpenDoc) onOpenDoc(n);
            else if (hasLink) openFile(r.link);
          }}
        >
          {n}
        </button>
        <button
          type="button"
          className={`tick${got ? ' on' : ''}`}
          disabled={disabled}
          title={got ? 'Clear received status' : 'Mark received'}
          aria-label={got ? `Clear received status for ${n}` : `Mark ${n} received`}
          aria-pressed={got}
          onClick={() => onSetStatus(n, 'received')}
        >
          <IconCheck />
        </button>
        <button
          type="button"
          className={`cross${r.st === 'query' ? ' on' : ''}`}
          disabled={disabled}
          title={r.st === 'query' ? 'Clear query status' : 'Mark queried'}
          aria-label={r.st === 'query' ? `Clear query status for ${n}` : `Mark ${n} queried`}
          aria-pressed={r.st === 'query'}
          onClick={() => onSetStatus(n, 'query')}
        >
          <IconX />
        </button>
        <button
          type="button"
          className={`dlBtn${hasLink ? ' has' : ''}`}
          title={fileTitle}
          aria-label={fileTitle}
          disabled={!hasLink && !onOpenDoc}
          onClick={() => {
            if (hasLink) {
              openFile(r.link);
              showToast(`Opening ${n}`);
            } else if (onOpenDoc) {
              onOpenDoc(n);
            }
          }}
        >
          <IconDownload />
        </button>
      </span>
    );
  };

  return (
    <div>
      <div className="docCount mono">{inHandCount} / {need.length} received</div>
      {beforeLogin !== undefined && (
        <div className="docPhaseNote">
          {beforeLogin
            ? `Before Login — pre-login documents${earlyCount ? ` + ${earlyCount} received early` : ''}${later ? ` · ${later} post-login document${later === 1 ? '' : 's'} will appear once a file reaches Login` : ''}`
            : 'A file has reached Login — full checklist'}
        </div>
      )}
      {entityLabel && <div className="lbl docEntityLbl">{entityLabel}</div>}
      {categories && categories.length > 0 ? (
        <div className="docCatList">
          {categories.map((cat) => (
            <div key={cat.category} className="docCatGroup">
              <div className="docCatTitle">{cat.category}</div>
              <div className="docChipGrid">{cat.names.map(renderChip)}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="docChipGrid">{need.map(renderChip)}</div>
      )}
      <div className="docChipsFoot">
        <button type="button" className="btn gh docFootBtn" onClick={downloadReceived}>
          <IconDownload />Download received ({inHandCount})
        </button>
        <button type="button" className="btn gh docFootBtn" onClick={exportList}>
          <IconFile />Document list (CSV)
        </button>
        {driveLink && /^https?:\/\//i.test(driveLink) && (
          <a
            className="btn gh docFootBtn"
            href={driveLink}
            target="_blank"
            rel="noopener noreferrer"
            style={{ textDecoration: 'none' }}
            title="Open the customer's Drive folder — Drive's Download gets every file at once"
          >
            Drive folder ↗
          </a>
        )}
      </div>
    </div>
  );
};
