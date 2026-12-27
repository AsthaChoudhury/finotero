import { useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, fmtD, stg } from '../../../types/pipeline';
import { disbursedOf, type ApiApplication, type ApiCommunication, type ApiDeal, type ApiLender, type ApiProduct } from '../../../lib/queries';

interface Props {
  deals: ApiDeal[];
  applications: ApiApplication[];
  lenders: ApiLender[];
  products: ApiProduct[];
  messages: ApiCommunication[];
  disbByApp: Parameters<typeof disbursedOf>[1];
}

export const HistoryPanel: FC<Props> = ({ deals, applications, lenders, products, messages, disbByApp }) => {
  const navigate = useNavigate();
  const [historyOpen, setHistoryOpen] = useState(false);
  const appProduct = (a: ApiApplication) => a.productName || (products.find((p) => p.id === a.productId)?.name ?? '');
  const appLender = (a: ApiApplication) => a.lenderName || 'Unassigned';
        const ev: [string, string, string, string, string?][] = [];
        deals.forEach((d) => ev.push([d.createdAt, 'Deal opened', '', '#6B7684']));
        applications.forEach((a) => {
          const lName = appLender(a);
          if (a.loginDate) ev.push([a.loginDate, `Logged with ${lName}`, `${appProduct(a) || '—'} · ${fmtA(a.loggedAmount)}`, '#1F8DA3', a.id]);
          if (a.outcomeDate) ev.push([a.outcomeDate, a.status === 'rejected' ? `Rejected by ${lName}` : a.status === 'custrej' ? `Dropped — ${lName}` : `Decision from ${lName}`, a.sanctionedAmount ? `sanctioned ${fmtA(a.sanctionedAmount)}` : '', stg(a.status).c, a.id]);
          if (a.status === 'disbursed' && a.stageAt) ev.push([a.stageAt, `Disbursed by ${lName}`, fmtA(disbursedOf(a, disbByApp)), '#B7860B', a.id]);
        });
        const KIND_LABEL: Record<string, string> = {
          docs: 'Documents chased', status: 'Status update sent', nudge: 'Follow-up sent', file_to_lender: 'File sent',
          lender_status: 'Status asked', mandate: 'Mandate emailed', mandate_forward: 'Mandate forwarded', other: 'Message sent',
        };
        messages.forEach((m) => {
          const lender = m.lenderId ? lenders.find((l) => l.id === m.lenderId)?.name : null;
          ev.push([m.createdAt, `${KIND_LABEL[m.kind] ?? 'Message sent'}${lender ? ` to ${lender}` : ''}`, `${m.channel === 'whatsapp' ? 'WhatsApp' : 'Email'} · ${m.recipient ?? ''}`, '#3F6E8C', m.applicationId ?? undefined]);
        });
        const logged = new Set(messages.map((m) => m.kind));
        deals.forEach((d) => {
          ([['mandateApprovedAt', 'Mandate drafted', ''], ['mandateSentAt', 'Mandate sent to customer', 'mandate'], ['mandateDate', 'Mandate signed', ''], ['mandateFwdAt', 'Mandate forwarded to lender', 'mandate_forward']] as const)
            .forEach(([k, l, kind]) => { if (d[k] && !(kind && logged.has(kind))) ev.push([d[k] as string, l, '', '#0E8A80']); });
        });
        ev.sort((x, y) => new Date(y[0]).getTime() - new Date(x[0]).getTime());
        const show = historyOpen ? ev : ev.slice(0, 8);
        return (
          <div className="panel">
            <h3>History · {ev.length} events</h3>
            <div style={{ padding: '4px 0 12px' }}>
              {show.map(([dt, l, s, col, aid], i) => (
                <div key={i} className={`tl${aid ? ' clk' : ''}`} onClick={aid ? () => navigate(`/file/${aid}`) : undefined}>
                  <span className="d mono">{fmtD(dt)}</span>
                  <span className="b"><i style={{ background: col }} /></span>
                  <span style={{ flex: 1 }}>
                    <div>{l}</div>
                    {s && <div style={{ fontSize: 11, color: 'var(--dim)' }}>{s}</div>}
                  </span>
                </div>
              ))}
              {ev.length > 8 && (
                <button className="li" style={{ justifyContent: 'center', color: 'var(--mut)', fontSize: 11, padding: 7 }} onClick={() => setHistoryOpen((o) => !o)}>
                  {historyOpen ? 'Show less' : `Show all ${ev.length} events`}
                </button>
              )}
            </div>
          </div>
        );
};
