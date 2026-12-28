import type { FC, ReactNode } from 'react';
import { disbursedByApp, disbursedOf, type ApiApplication, type ApiDisbursement, type ApiLender, type ApiProduct } from '../../../lib/queries';
import { splitLenderFiles } from '../../../lib/lenderRows';
import { LenderRow } from './LenderRow';

interface Props {
  applications: ApiApplication[];
  lenders: ApiLender[];
  products: ApiProduct[];
  tranches: ApiDisbursement[];
  /** Permission is still decided per deal, so it is asked per file. */
  canEdit: (a: ApiApplication) => boolean;
  /** Names the deal a file is on, when the customer has several. */
  dealLabel: (a: ApiApplication) => string | undefined;
  onOnePager: (a: ApiApplication) => void;
  /** Shown below the files. */
  children?: ReactNode;
}

/** One row per lender file, most advanced first; parked files are folded away at the end. */
export const LendersPanel: FC<Props> = ({ applications, lenders, products, tranches, canEdit, dealLabel, onOnePager, children }) => {
  const { active, parked } = splitLenderFiles(applications);
  const disbByApp = disbursedByApp(tranches);
  const lenderOpts = [...lenders].sort((a, b) => a.name.localeCompare(b.name));
  const productOpts = products.filter((p) => p.isActive !== false);

  const row = (a: ApiApplication) => (
    <LenderRow
      key={a.id} app={a} dealLabel={dealLabel(a)} lenders={lenderOpts} products={productOpts}
      tranches={tranches.filter((t) => t.applicationId === a.id)} disbursed={disbursedOf(a, disbByApp)} canEdit={canEdit(a)} onOnePager={() => onOnePager(a)}
    />
  );

  return (
    <div className="panel">
      <h3>
        Lenders
        <span className="lendSub">
          {applications.length
            ? `${active.length} active${parked.length ? ` · ${parked.length} declined or on hold` : ''}${active.length > 1 ? ' · most advanced first' : ''}`
            : 'none yet'}
        </span>
      </h3>
      <div className="lendList">
        {!applications.length && <div className="lendMut">Not logged with any lender yet. Use “Add lenders” above.</div>}
        {applications.length > 0 && !active.length && <div className="lendMut">No active lender right now.</div>}
        {active.map(row)}
        {parked.length > 0 && (
          <details>
            <summary>Declined or on hold · {parked.length}</summary>
            <div className="lendList inner">{parked.map(row)}</div>
          </details>
        )}
      </div>
      {children}
    </div>
  );
};
