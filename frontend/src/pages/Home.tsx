
import { useMemo, useState, type CSSProperties, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { CommonActions } from '../components/shared/CommonActions';
import { NewlyAssigned } from '../components/shared/NewlyAssigned';
import { StarButton } from '../components/customers/StarButton';
import { useCardDrag } from '../components/home/useCardDrag';
import { IconSpark } from '../components/icons/icon';
import { fmtD, STAGES, stg, isSettled } from '../types/pipeline';
import {
  ENTITY_TYPE_LABELS,
  type EntityType,
} from '../types/company';
import {
  useAllCompanyDocuments,
  useApplications,
  useChecklistItems,
  useCompanies,
  useDeals,
  useMeetings,
} from '../lib/queries';
import { toMeeting } from '../lib/book';
import { buildHomeSummary } from '../lib/homeSummary';
import { dueNowCount } from '../lib/reminders';
import { useReminders } from '../lib/useReminders';
import { errorMessage } from '../lib/api';
import { canTransition, useChangeApplicationStatus } from '../lib/mutations';
import { openMeeting } from '../lib/meetingBus';
import { docProgress } from '../lib/queries';
import { NEXT_STEPS } from '../lib/nextSteps';
import { moveStar, placeStar, starredFirst } from '../lib/stars';
import { useStars } from '../lib/useStars';

/** Unstarred cards shown before "Show all". Starred ones are always shown. */
const CARD_CAP = 12;

const dayStart = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value.slice(0, 10) + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? null : date;
};

const daysBetween = (from?: string | null, to?: string | null) => {
  const a = dayStart(from);
  const b = dayStart(to);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
};

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const dateLabel = (value?: string | null) => {
  if (!value) return '';
  return fmtD(value);
};

const amountLabel = (value: number | null | undefined) => {
  const n = Number(value);
  if (value == null || !Number.isFinite(n) || n === 0) {
    return '';
  }
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
};

const sanctionedKpiLabel = (value: number) =>
  `₹${(Math.round(value * 10) / 10).toLocaleString('en-IN')} Cr`;

const statusLabel = (status: string) => stg(status).short;

const statusColor = (status: string) => stg(status).c;

const stageIndex = (status: string) => {
  const index = STAGES.findIndex((stage) => stage.id === status);
  return index < 0 ? -1 : index;
};

const formatEntity = (entityType: EntityType) =>
  ENTITY_TYPE_LABELS[entityType];

export const Home: FC = () => {
  const navigate = useNavigate();

  const companies = useCompanies();
  const deals = useDeals();
  const applications = useApplications();
  const meetings = useMeetings();
  const reminders = useReminders();
  const checklist = useChecklistItems();
  const companyDocs = useAllCompanyDocuments();

  const all = [companies, deals, applications, meetings, checklist, companyDocs];

  const changeStatus = useChangeApplicationStatus();

  const { stars, ready: starsReady, toggle: toggleStar, setOrder } = useStars();
  const drag = useCardDrag(starsReady, (dragId, targetId, after) =>
    setOrder(placeStar(stars, dragId, targetId, after)));

  const [showAllCustomers, setShowAllCustomers] = useState(false);
  const [showQuietCustomers, setShowQuietCustomers] = useState(false);
  const [tipsOn, setTipsOn] = useState(true);

  const today = todayISO();

  const d = useMemo(() => {
    if (
      !companies.data ||
      !deals.data ||
      !applications.data ||
      !meetings.data ||
      !checklist.data ||
      !companyDocs.data
    ) {
      return null;
    }

    return buildHomeSummary({
      companies: companies.data,
      deals: deals.data,
      applications: applications.data,
      lenders: [],
      products: [],
      disbursements: [],
      meetings: meetings.data.map(toMeeting),
      checklist: checklist.data,
      companyDocs: companyDocs.data,
    });
  }, [
    companies.data,
    deals.data,
    applications.data,
    meetings.data,
    checklist.data,
    companyDocs.data,
  ]);

  const activeCustomers = useMemo(() => {
    if (!companies.data || !applications.data || !deals.data) {
      return [];
    }

    const rows = companies.data.map((company) => {
      const customerApps = applications.data!.filter(
        (app) => app.companyId === company.id
      );

      const liveApps = customerApps
        .filter((app) => !isSettled(app.status))
        .sort((a, b) => {
          const overdueA =
            a.nextActionDate && a.nextActionDate < today ? 1 : 0;
          const overdueB =
            b.nextActionDate && b.nextActionDate < today ? 1 : 0;

          if (overdueA !== overdueB) return overdueB - overdueA;

          return stageIndex(b.status) - stageIndex(a.status);
        });

      const customerDeals = deals.data!.filter(
        (deal) => deal.companyId === company.id
      );

      const customerMeetings = (meetings.data || [])
        .filter(
          (meeting) =>
            meeting.companyId === company.id &&
            meeting.meetingAt >= new Date().toISOString()
        )
        .sort((a, b) => a.meetingAt.localeCompare(b.meetingAt));

      const latestMeeting = customerMeetings[0];

      const progress = docProgress(
        company.entityType,
        checklist.data || [],
        (companyDocs.data || []).filter(
          (document) => document.companyId === company.id
        ),
        customerApps
      );

      const nextActions = liveApps
        .filter((app) => app.nextAction)
        .sort((a, b) => {
          const da = a.nextActionDate || '9999-12-31';
          const db = b.nextActionDate || '9999-12-31';
          return da.localeCompare(db);
        });

      const nextAction = nextActions[0] || null;

      const amount = customerDeals.reduce(
        (sum, deal) => sum + (Number(deal.amountRequested) || 0),
        0
      );

      const overdue = liveApps.some(
        (app) => app.nextActionDate && app.nextActionDate < today
      );

      const daysSinceUpdate = daysBetween(company.updatedAt, today) ?? 999;

      const isActive =
        liveApps.length > 0 ||
        daysSinceUpdate <= 30;

      const score =
        (overdue ? 100 : 0) +
        liveApps.reduce(
          (sum, app) => sum + Math.max(0, stageIndex(app.status)),
          0
        ) +
        (daysSinceUpdate <= 7 ? 20 : daysSinceUpdate <= 14 ? 10 : 0) +
        (latestMeeting ? 5 : 0);

      return {
        company,
        customerApps,
        liveApps,
        customerDeals,
        latestMeeting,
        nextAction,
        pendingDocuments: progress.pending.length,
        queryDocuments: progress.query.length,
        amount,
        overdue,
        isActive,
        score,
        daysSinceUpdate,
      };
    });

    return rows.sort((a, b) => {
      if (a.overdue !== b.overdue) return Number(b.overdue) - Number(a.overdue);
      return b.score - a.score;
    });
  }, [
    companies.data,
    applications.data,
    deals.data,
    meetings.data,
    checklist.data,
    companyDocs.data,
    today,
  ]);

  const failed = all.find((query) => query.isError);

  const header = (
    <div className="top">
      <div>
        <h1>Overview</h1>
        <div className="subT">Your customers, priorities and next moves.</div>
      </div>
      <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
        <CommonActions />
      </div>
    </div>
  );

  if (failed) {
    return (
      <>
        {header}
        <div className="body">
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load your book: {errorMessage(failed.error)}{' '}
            <button
              className="btn gh"
              onClick={() =>
                all.forEach((query) => query.isError && query.refetch())
              }
            >
              Retry
            </button>
          </div>
        </div>
      </>
    );
  }

  if (!d || !companies.data || !applications.data) {
    return (
      <>
        {header}
        <div className="body">
          <div className="empty">Loading your book…</div>
        </div>
      </>
    );
  }

  const liveApps = applications.data.filter(
    (app) => !isSettled(app.status)
  );

  const dueCount = dueNowCount(reminders);

  const sanctionedApps = applications.data.filter(
    (app) => Number(app.sanctionedAmount) > 0 && !['rejected', 'custrej'].includes(app.status)
  );

  const sanctionedTotal = sanctionedApps.reduce(
    (sum, app) => sum + Number(app.sanctionedAmount),
    0
  );

  const isStarred = (row: (typeof activeCustomers)[number]) => stars.includes(row.company.id);
  const active = starredFirst(
    activeCustomers.filter((row) => row.isActive || isStarred(row)),
    stars,
    (row) => row.company.id,
  );
  const quiet = activeCustomers.filter((row) => !row.isActive && !isStarred(row));
  const starredIds = active.filter(isStarred).map((row) => row.company.id);

  const visibleCustomers = showAllCustomers
    ? active
    : active.slice(0, starredIds.length + CARD_CAP);

  const move = (appId: string, to: string) => {
    const app = applications.data?.find((item) => item.id === appId);
    if (app && canTransition(app.status, to)) {
      changeStatus.mutate({ app, to });
    }
  };

  const openCustomer = (id: string) => navigate(`/customers/${id}`);

  const openFile = (id: string) => navigate(`/file/${id}`);

  const openNextAction = (appId: string) => openFile(appId);

  const renderCustomerCard = (row: (typeof activeCustomers)[number]) => {
    const {
      company,
      liveApps: customerLiveApps,
      nextAction,
      latestMeeting,
      pendingDocuments,
      queryDocuments,
      amount,
      overdue,
      daysSinceUpdate,
    } = row;

    const bestApp = customerLiveApps[0];
    const starAt = starredIds.indexOf(company.id);

    return (
      <article
        className={`homeV2-card ${overdue ? 'is-overdue' : ''} ${drag.markClass(company.id)}`}
        key={company.id}
        {...drag.cardProps(company.id)}
      >
        <div className="homeV2-cardTop">
          <div className="homeV2-starCol">
            <span className="fxGrip" title="Drag to set your order" aria-hidden="true">⠿</span>
            <StarButton
              name={company.name}
              on={starAt >= 0}
              disabled={!starsReady}
              onToggle={() => toggleStar(company.id)}
            />
          </div>
          <div className="homeV2-cardIdentity">
            <button
              type="button"
              className="homeV2-customerName"
              onClick={() => openCustomer(company.id)}
            >
              {company.name}
            </button>
            <div className="homeV2-entity">
              {formatEntity(company.entityType)}
            </div>
          </div>

          {amount > 0 && (
            <div className="homeV2-amount mono">
              {amountLabel(amount)}
            </div>
          )}

          {starAt >= 0 && starredIds.length > 1 && (
            <div className="homeV2-starMove">
              <button
                type="button"
                aria-label={`Move ${company.name} up`}
                title="Move up"
                disabled={starAt === 0}
                onClick={() => setOrder(moveStar(stars, company.id, -1, starredIds))}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Move ${company.name} down`}
                title="Move down"
                disabled={starAt === starredIds.length - 1}
                onClick={() => setOrder(moveStar(stars, company.id, 1, starredIds))}
              >
                ↓
              </button>
            </div>
          )}
        </div>

        <div className="homeV2-statusLine">
          {bestApp ? (
            <>
              <span
                className="homeV2-status"
                style={{ '--sc': statusColor(bestApp.status) } as CSSProperties}
              >
                <i />
                {bestApp.lenderName || 'No lender'} · {statusLabel(bestApp.status)}
              </span>

              {customerLiveApps.length > 1 && (
                <span className="homeV2-moreApps">
                  +{customerLiveApps.length - 1} more
                </span>
              )}
            </>
          ) : (
            <span className="homeV2-noStatus">No live lender application</span>
          )}

          <span
            className={`homeV2-activity ${
              daysSinceUpdate <= 3
                ? 'hot'
                : daysSinceUpdate <= 14
                  ? 'warm'
                  : 'cold'
            }`}
          >
            {daysSinceUpdate === 0
              ? 'Updated today'
              : daysSinceUpdate === 1
                ? 'Updated yesterday'
                : daysSinceUpdate < 999
                  ? `Updated ${daysSinceUpdate}d ago`
                  : 'No recent update'}
          </span>
        </div>

        {nextAction && (
          <button
            className={`homeV2-nextAction ${
              overdue ? 'overdue' : ''
            }`}
            onClick={() => openNextAction(nextAction.id)}
          >
            <b>
              {overdue ? 'Overdue' : 'Next step'}
            </b>
            <span>{nextAction.nextAction}</span>
            {nextAction.nextActionDate && (
              <time>{dateLabel(nextAction.nextActionDate)}</time>
            )}
          </button>
        )}

        <div className="homeV2-details">
          {latestMeeting && (
            <button
              className="homeV2-detail"
              onClick={() => openMeeting({ id: latestMeeting.id })}
            >
              <span className="homeV2-detailLabel">
                Meeting · {dateLabel(latestMeeting.meetingAt)}
              </span>
              <span>{latestMeeting.title}</span>
            </button>
          )}

          {pendingDocuments > 0 && (
            <button
              className="homeV2-detail"
              onClick={() => navigate('/documents')}
            >
              <span className="homeV2-detailLabel">Documents</span>
              <span>
                {pendingDocuments} pending
                {queryDocuments > 0
                  ? ` · ${queryDocuments} queries`
                  : ''}
              </span>
            </button>
          )}

          {!latestMeeting && pendingDocuments === 0 && (
            <div className="homeV2-detail">
              <span className="homeV2-detailLabel">Contact</span>
              <span>
                {company.contactEmail ||
                  company.contactPhone ||
                  'No contact details recorded'}
              </span>
            </div>
          )}
        </div>

        {bestApp && NEXT_STEPS[bestApp.status] && (
          <div className="homeV2-actions">
            {NEXT_STEPS[bestApp.status]
              .filter((step) => canTransition(bestApp.status, step.to))
              .slice(0, 2)
              .map((step) => (
                <button
                  key={step.to}
                  className={`homeV2-action ${
                    step.to === 'disbursed' ? 'primary' : ''
                  }`}
                  disabled={changeStatus.isPending}
                  onClick={() => move(bestApp.id, step.to)}
                >
                  {step.label}
                  <span>→</span>
                </button>
              ))}
          </div>
        )}

        <div className="homeV2-cardFooter">
          <button onClick={() => openCustomer(company.id)}>
            Open customer <span>↗</span>
          </button>
          {bestApp && (
            <button onClick={() => openFile(bestApp.id)}>
              Open file <span>↗</span>
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <>
      {header}

      <div className="body homeV2">
        <div className="homeV2-assigned">
          <NewlyAssigned />
        </div>

        <div className="homeV2-main">
          <section className="homeV2-cardShell">
            <div className="homeV2-sectionHead">
              <div>
                <div className="homeV2-sectionTitle">Today</div>
                <div className="homeV2-sectionSub">
                  Your book at a glance
                </div>
              </div>
              <div className="homeV2-date">
                {new Date().toLocaleDateString('en-IN', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })}
              </div>
            </div>

            <div className="homeV2-todayGrid">
              <button
                className="homeV2-kpi"
                onClick={() => navigate('/reminders')}
              >
                <span className="homeV2-kpiLabel">Follow-ups due</span>
                <b className={`homeV2-kpiValue ${dueCount ? 'red' : ''}`}>
                  {dueCount}
                </b>
                <span className="homeV2-kpiNote">
                  {dueCount ? 'Today or overdue' : 'Nothing overdue'}
                </span>
              </button>

              <button
                className="homeV2-kpi"
                onClick={() => navigate('/deals')}
              >
                <span className="homeV2-kpiLabel">Live files</span>
                <b className="homeV2-kpiValue">{liveApps.length}</b>
                <span className="homeV2-kpiNote">
                  Across {d.openDeals} customers
                </span>
              </button>

              <button
                type="button"
                className="homeV2-kpi"
                onClick={() => navigate('/deals')}
              >
                <span className="homeV2-kpiLabel">Sanctioned</span>
                <b className="homeV2-kpiValue mono">
                  {sanctionedTotal > 0 ? sanctionedKpiLabel(sanctionedTotal) : '₹0 Cr'}
                </b>
                <span className="homeV2-kpiNote">
                  {sanctionedApps.length
                    ? `${sanctionedApps.length} file${sanctionedApps.length === 1 ? '' : 's'}`
                    : 'No sanctioned files yet'}
                </span>
              </button>
            </div>
          </section>

          <section className="homeV2-cardShell">
            <div className="homeV2-sectionHead">
              <div>
                <div className="homeV2-sectionTitle">Needs attention</div>
                <div className="homeV2-sectionSub">
                  Follow-ups and files that have gone quiet
                </div>
              </div>
              <span className="homeV2-customerCount">
                {d.needs.length} open
              </span>
            </div>

            <div className="homeV2-moves">
              {d.needs.length ? (
                d.needs.slice(0, 4).map((item) => (
                  <button
                    className="homeV2-move"
                    key={item.appId}
                    onClick={() => openFile(item.appId)}
                  >
                    <i
                      className="homeV2-moveDot"
                      style={{
                        background:
                          item.kind === 'due'
                            ? 'var(--red)'
                            : 'var(--gold)',
                      }}
                    />
                    <span className="homeV2-moveText">
                      <span className="homeV2-moveName">
                        {item.customerName}
                      </span>
                      <span className="homeV2-moveSub">
                        {item.lender || 'No lender'} · {item.nextAction || 'No next action recorded'}
                      </span>
                    </span>
                    <span
                      className={`homeV2-moveDate mono${
                        item.kind === 'due'
                          ? item.daysUntilOrQuiet < 0
                            ? ' late'
                            : item.daysUntilOrQuiet === 0
                              ? ' due'
                              : ''
                          : ' quiet'
                      }`}
                    >
                      {item.kind === 'due'
                        ? item.daysUntilOrQuiet < 0
                          ? `${-item.daysUntilOrQuiet}d late`
                          : item.daysUntilOrQuiet === 0
                            ? 'Today'
                            : `In ${item.daysUntilOrQuiet}d`
                        : `${item.daysUntilOrQuiet}d quiet`}
                    </span>
                  </button>
                ))
              ) : (
                <div className="homeV2-empty">
                  No overdue follow-ups or stalled files.
                </div>
              )}
            </div>

            {d.needs.length > 4 && (
              <button
                className="homeV2-link"
                style={{ marginTop: 12 }}
                onClick={() => navigate('/reminders')}
              >
                View all {d.needs.length} items →
              </button>
            )}
          </section>
        </div>

        <div className="homeV2-customersHead">
          <div>
            <div className="homeV2-sectionTitle">
              Active customers · {active.length}
            </div>
            <div className="homeV2-sectionSub">
              Your starred customers first, then by overdue actions, pipeline stage and recent updates.
              Drag a card to set your order.
            </div>
          </div>

          <div className="homeV2-customerCount">
            Showing {visibleCustomers.length} of {active.length}
          </div>
        </div>

        <div className="homeV2-customerGrid">
          {visibleCustomers.length ? (
            visibleCustomers.map(renderCustomerCard)
          ) : (
            <div className="homeV2-empty">
              No active customers at the moment.
            </div>
          )}
        </div>

        {active.length > starredIds.length + CARD_CAP && (
          <div style={{ textAlign: 'center', marginTop: 15 }}>
            <button
              className="homeV2-link"
              onClick={() => setShowAllCustomers((value) => !value)}
            >
              {showAllCustomers
                ? 'Show fewer customers'
                : `Show all ${active.length} active customers`}
            </button>
          </div>
        )}

        {quiet.length > 0 && (
          <section className="homeV2-quiet">
            <div className="homeV2-sectionHead" style={{ marginBottom: 0 }}>
              <div>
                <div className="homeV2-sectionTitle">
                  Quiet customers · {quiet.length}
                </div>
                <div className="homeV2-sectionSub">
                  Customers without a live file or recent updates.
                </div>
              </div>

              <button
                className="homeV2-link"
                onClick={() => setShowQuietCustomers((value) => !value)}
              >
                {showQuietCustomers ? 'Hide' : 'Show'}
              </button>
            </div>

            {showQuietCustomers && (
              <div className="homeV2-quietList">
                {quiet.map((row) => (
                  <button
                    className="homeV2-quietItem"
                    key={row.company.id}
                    onClick={() => openCustomer(row.company.id)}
                  >
                    {row.company.name}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {tipsOn && (
          <div className="homeV2-tip">
            <IconSpark />
            <span style={{ flex: 1 }}>
              Keep your next actions and follow-up dates updated to make this
              overview more useful.
            </span>
            <button onClick={() => setTipsOn(false)}>Dismiss</button>
          </div>
        )}
      </div>
    </>
  );
};

export default Home;
