import { useCallback, useEffect, useRef, useState, type FC, type ReactNode } from 'react';
import { errorMessage } from '../../../lib/api';
import { FRAME_HTML, layOut, savePdf, type PageDoc } from '../../../lib/pdfPages';
import { IconDownload, IconX } from '../../icons/icon';
import { showToast } from '../../shared/Toast';

interface Props {
  title: string;
  /** Undefined while something it needs is loading. */
  doc?: PageDoc;
  /** Set when something it needs could not be loaded. */
  error?: unknown;
  fileName: string;
  /** Why it can't be downloaded yet. */
  blocked?: string;
  /** Runs before the PDF is made. False stops it. */
  beforeSave?: () => Promise<boolean>;
  /** Asked before closing. */
  unsaved?: boolean;
  onClose: () => void;
  children?: ReactNode;
}

/** A page preview with a download button, and room for a form beside it. */
export const PdfWindow: FC<Props> = ({ title, doc, error, fileName, blocked, beforeSave, unsaved = false, onClose, children }) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);
  const [pages, setPages] = useState(0);
  const [busy, setBusy] = useState(false);
  const [opener] = useState(() => document.activeElement);

  useEffect(() => {
    closeRef.current?.focus();
    return () => { if (opener instanceof HTMLElement) opener.focus(); };
  }, [opener]);

  // As text, so the page is laid out again only when something on it changes.
  const content = doc && JSON.stringify(doc);
  useEffect(() => {
    const inner = frame.current?.contentDocument;
    // While a PDF is being made the pages must stay as they are.
    if (!ready || busy || !content || !inner) return;
    setPages(layOut(inner, JSON.parse(content)));
    frame.current!.style.height = `${inner.body.scrollHeight}px`;
  }, [ready, busy, content]);

  const close = useCallback(() => {
    if (!busy && (!unsaved || window.confirm('Close without saving your changes?'))) onClose();
  }, [busy, unsaved, onClose]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [close]);

  const download = async () => {
    const inner = frame.current?.contentDocument;
    if (busy || !doc || !inner) return;
    setBusy(true);
    try {
      if (beforeSave && !(await beforeSave())) return;
      setPages(layOut(inner, doc));
      await savePdf(inner, fileName);
    } catch (e) {
      showToast(`Could not make the PDF: ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pdfWin" role="dialog" aria-modal="true" aria-label={title}>
      <header>
        <b>{title}</b>
        <span>{blocked ?? (doc && pages ? `${pages} page${pages === 1 ? '' : 's'} · only what is on file` : '')}</span>
        <button type="button" className="btn pri" disabled={!doc || !ready || !!blocked || busy} onClick={download}><IconDownload />{busy ? 'Making the PDF…' : 'Download PDF'}</button>
        <button ref={closeRef} type="button" className="btn gh" aria-label="Close" disabled={busy} onClick={close}><IconX /></button>
      </header>
      <div className="pdfBody">
        {children && <aside>{children}</aside>}
        <div className="pdfPages">
          {!doc && (error
            ? <div className="empty" style={{ color: 'var(--red)' }}>Couldn't load what goes on the page: {errorMessage(error)}. Close this and try again.</div>
            : <div className="empty">Loading…</div>)}
          {/* No scripts run inside; the page is filled from here. */}
          <iframe ref={frame} title="Preview" sandbox="allow-same-origin" srcDoc={FRAME_HTML} hidden={!doc} onLoad={() => setReady(true)} />
        </div>
      </div>
    </div>
  );
};
