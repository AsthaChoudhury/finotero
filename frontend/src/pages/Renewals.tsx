import { useEffect, useMemo, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, fmtD, isSettled, REN_ST, stg } from '../types/pipeline';
import { EditableCell } from '../components/customers/Editablecell';
import { CommonActions } from '../components/shared/CommonActions';
import { CustomerComposer } from '../components/shared/Composers';
import { IconMail, IconWhatsapp } from '../components/icons/icon';
import { errorMessage } from '../lib/api';
import {
  useApplications,
  useDeals,
  useLenders,
  type ApiApplication,
  type ApiDeal,
} from '../lib/queries';
import { strOrNull, useUpdateDeal } from '../lib/mutations';

const MOBILE_QUERY = '(max-width: 820px)';

const parseIsoUtc = (iso: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) {
    const t = Date.parse(iso);
    return Number.isNaN(t) ? null : t;
  }
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};

const daysUntil = (iso: string): number => {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const targetUtc = parseIsoUtc(iso);
  if (targetUtc == null) return 0;
  return Math.round((targetUtc - todayUtc) / 86400000);
};

type ComposeTarget = {
  companyId: string;
  dealId: string;
  channel: 'whatsapp' | 'email';
};

export const Renewals: FC = () => {
  const navigate = useNavigate();
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const lendersQ = useLenders();
  const updateDeal = useUpdateDeal();
  const [compose, setCompose] = useState<ComposeTarget | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOBILE_QUERY).matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const lenderNameById = useMemo(() => {
    const map = new Map<string, string>();
    (lendersQ.data ?? []).forEach((l) => map.set(l.id, l.name));
    return map;
  }, [lendersQ.data]);

  const liveAppsByDeal = useMemo(() => {
    const map = new Map<string, ApiApplication[]>();
    (appsQ.data ?? []).forEach((a) => {
      if (isSettled(a.status)) return;
      const list = map.get(a.dealId);
      if (list) list.push(a);
      else map.set(a.dealId, [a]);
    });
    return map;
  }, [appsQ.data]);

  const rows = useMemo(
    () =>
      (dealsQ.data ?? [])
        .filter((d) => Boolean(d.renewalDate))
        .map((d) => ({
          d,
          days: daysUntil(d.renewalDate!),
          existingLenderName: d.existingLenderId ? (lenderNameById.get(d.existingLenderId) ?? '') : '',
          live: liveAppsByDeal.get(d.id) ?? [],
        }))
        .sort((a, b) => a.days - b.days),
    [dealsQ.data, lenderNameById, liveAppsByDeal],
  );

  const patch = (d: ApiDeal, changes: Record<string, unknown>) => updateDeal.mutate({ deal: d, changes });

  return (
    <>
      <div className="top">
        <div>
          <h1>Renewals</h1>
          <div className="subT">Every deal with a renewal date, soonest first</div>
        </div>
        <div className="renTopAct">
          <CommonActions />
        </div>
      </div>

      <div className="body">
        {dealsQ.isLoading ? (
          <div className="skel" style={{ height: 220 }} />
        ) : dealsQ.isError ? (
          <div className="panel renStatePanel">
            <div className="empty renErrText">
              Could not load renewals: {errorMessage(dealsQ.error)}
            </div>
            <button type="button" className="btn" onClick={() => void dealsQ.refetch()}>
              Retry
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="panel">
            <div className="empty">No renewal dates set yet.</div>
          </div>
        ) : isMobile ? (
          <div className="renMobList">
            {rows.map(({ d, days, existingLenderName, live }) => {
              const daysColor =
                days < 0 ? 'var(--red)' : days <= 30 ? 'var(--gold)' : 'var(--mut)';
              return (
                <div
                  key={d.id}
                  className="lcard renMobCard"
                  onClick={() => navigate(`/customers/${d.companyId}`)}
                >
                  <div className="lcardTop">
                    <div className="renMobHead">
                      <button
                        type="button"
                        className="lnk renMobName"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/customers/${d.companyId}`);
                        }}
                      >
                        {d.companyName}
                      </button>
                      <span className="mono renMobDays" style={{ color: daysColor }}>
                        {days < 0 ? `${-days}d over` : `${days}d`}
                      </span>
                    </div>
                    <div className="renMobSub">
                      <span>{fmtD(d.renewalDate)}</span>
                      <span>·</span>
                      {existingLenderName ? (
                        <button
                          type="button"
                          className="heroLink renMobFiBtn"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/lenders/${encodeURIComponent(existingLenderName)}`);
                          }}
                        >
                          {existingLenderName}
                        </button>
                      ) : (
                        <span>no lender on file</span>
                      )}
                    </div>
                  </div>

                  <div className="lcardMeta">
                    <span className="mchip">{d.renewalStatus || 'Due'}</span>
                    {d.amountRequested ? (
                      <span className="mchip">{fmtA(d.amountRequested)}</span>
                    ) : null}
                    {live.slice(0, 2).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        className="lchip"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/file/${a.id}`);
                        }}
                        title={`${a.lenderName} · ${stg(a.status).short}`}
                      >
                        <i style={{ background: stg(a.status).c }} />
                        <span>{a.lenderName}</span>
                      </button>
                    ))}
                    {live.length > 2 ? (
                      <span className="mchip">+{live.length - 2}</span>
                    ) : null}
                  </div>

                  <div className="lcardFoot">
                    <span className="renFootSpacer" />
                    <button
                      type="button"
                      className="gearbtn"
                      title={`WhatsApp ${d.companyName}`}
                      aria-label={`WhatsApp ${d.companyName}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setCompose({ companyId: d.companyId, dealId: d.id, channel: 'whatsapp' });
                      }}
                    >
                      <IconWhatsapp />
                    </button>
                    <button
                      type="button"
                      className="gearbtn"
                      title={`Email ${d.companyName}`}
                      aria-label={`Email ${d.companyName}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setCompose({ companyId: d.companyId, dealId: d.id, channel: 'email' });
                      }}
                    >
                      <IconMail />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="tw renTableWrap">
            <table className="renTable">
              <thead>
                <tr>
                  <th className="nm">Customer</th>
                  <th>FI</th>
                  <th>Live files</th>
                  <th>Renewal date</th>
                  <th>Days</th>
                  <th>Status</th>
                  <th className="renAmtHead">Requirement</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ d, days, existingLenderName, live }) => {
                  const daysColor =
                    days < 0
                      ? 'var(--red)'
                      : days <= 30
                        ? 'var(--gold)'
                        : days <= 90
                          ? 'var(--decision)'
                          : 'var(--dim)';
                  return (
                    <tr key={d.id}>
                      <td className="nm">
                        <button
                          type="button"
                          className="lnk renCustBtn"
                          title={d.companyName}
                          onClick={() => navigate(`/customers/${d.companyId}`)}
                        >
                          {d.companyName}
                        </button>
                      </td>
                      <td>
                        {existingLenderName ? (
                          <button
                            type="button"
                            className="heroLink renFiLink"
                            onClick={() => navigate(`/lenders/${encodeURIComponent(existingLenderName)}`)}
                          >
                            {existingLenderName}
                          </button>
                        ) : (
                          <span className="renNone">none on file</span>
                        )}
                      </td>
                      <td>
                        {live.length > 0 ? (
                          <div className="renLiveWrap">
                            {live.slice(0, 2).map((a) => (
                              <button
                                key={a.id}
                                type="button"
                                className="lchip"
                                onClick={() => navigate(`/file/${a.id}`)}
                                title={`${a.lenderName} · ${stg(a.status).short}`}
                              >
                                <i style={{ background: stg(a.status).c }} />
                                <span>{a.lenderName}</span>
                              </button>
                            ))}
                            {live.length > 2 ? (
                              <span className="renMoreCount">+{live.length - 2}</span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="renNone">no live lender</span>
                        )}
                      </td>
                      <td>
                        <EditableCell
                          key={`${d.id}-date-${d.renewalDate ?? ''}`}
                          value={d.renewalDate}
                          type="date"
                          onCommit={(v) => patch(d, { renewalDate: strOrNull(v) })}
                        />
                      </td>
                      <td className="mono renDaysCell" style={{ color: daysColor }}>
                        {days < 0 ? `${-days}d overdue` : `${days}d`}
                      </td>
                      <td>
                        <select
                          id={`ren-status-${d.id}`}
                          name={`ren-status-${d.id}`}
                          aria-label={`Renewal status for ${d.companyName}`}
                          className="q renStatusSel"
                          value={d.renewalStatus ?? ''}
                          onChange={(e) => patch(d, { renewalStatus: e.target.value || null })}
                        >
                          <option value="">—</option>
                          {REN_ST.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="mono renAmtCell">{fmtA(d.amountRequested)}</td>
                      <td>
                        <EditableCell
                          key={`${d.id}-rem-${d.remarks ?? ''}`}
                          value={d.remarks}
                          muted
                          width={180}
                          onCommit={(v) => patch(d, { remarks: strOrNull(v) })}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {compose ? (
        <CustomerComposer
          companyId={compose.companyId}
          dealId={compose.dealId}
          kind="nudge"
          channel={compose.channel}
          onClose={() => setCompose(null)}
        />
      ) : null}
    </>
  );
};

export default Renewals;
