import type { FC } from 'react';
import { IconDrive, IconWhatsapp, IconMail, IconCheck } from '../icons/icon';
import { useDriveStatus } from '../../lib/queries';
import { ReadNewFiles } from './ReadNewFiles';

export interface Source { key: 'drive' | 'wa' | 'mail'; label: string; connected: boolean; detail: string }

export const defaultSources: Source[] = [
  { key: 'drive', label: 'Google Drive', connected: false, detail: "Read each customer's folder automatically" },
  { key: 'wa', label: 'WhatsApp', connected: false, detail: 'Not connected yet' },
  { key: 'mail', label: 'Email', connected: false, detail: 'Not connected yet' },
];

export const useSources = (sources: Source[] = defaultSources): Source[] => {
  const drive = !!useDriveStatus().data?.enabled;
  return sources.map((s) => (s.key === 'drive' && drive
    ? { ...s, connected: true, detail: "Customers' folders are read every few minutes" } : s));
};

export const SourcesBar: FC<{ sources: Source[] }> = ({ sources: given }) => {
  const sources = useSources(given);
  return (
  <div className="intbar">
    {sources.map((s) => (
      <div className="intcard" key={s.key}>
        <span style={{ color: s.connected ? 'var(--teal)' : 'var(--dim)' }}>
          {s.key === 'drive' ? <IconDrive /> : s.key === 'wa' ? <IconWhatsapp /> : <IconMail />}
        </span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500 }}>{s.label}</div>
          <div style={{ fontSize: 11, color: 'var(--dim)' }}>{s.detail}</div>
        </div>
        {s.connected ? (
          <>
            <span className="stpill" style={{ color: 'var(--teal)', background: '#0E8A801A', marginRight: 7 }}><IconCheck />Connected</span>
            {s.key === 'drive' && <ReadNewFiles />}
          </>
        ) : (
          <button className="btn pri">Connect</button>
        )}
      </div>
    ))}
  </div>
  );
};
