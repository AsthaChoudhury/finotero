import type { FC,ReactNode } from 'react';
import { fmtD } from '../../../types/pipeline';
import type { DealLineItem } from '../../../lib/customerHeader';
import type { ApiDeal,ApiUser } from '../../../lib/queries';
import { AssignSelect } from './AssignSelect';

interface Props {
  name: string;
  entityLabel: string;
  /** "formerly …", or empty. */
  former: string;
  line: DealLineItem[];
  /** The customer's only deal, for an admin. With several deals each card has its own assignee. */
  assignDeal: ApiDeal | null;
  users: ApiUser[] | undefined;
  /** The star button, shown beside the name. */
  star: ReactNode;
  /** Pinned notes, shown under the name. Clicking one opens the notes. */
  pins: { id: string; text: string }[];
  onOpenNotes: () => void;
  /** The toolbar. */
  children: ReactNode;
}

/** Top of the customer page: identity and numbers, one toolbar, one meta line. */
export const CustomerHeader: FC<Props> = ({ name, entityLabel, former, line, assignDeal, users, star, pins, onOpenNotes, children }) => {
  const assignedBy = users?.find((u) => u.id === assignDeal?.assignedById)?.name;
  return (
    <div className="recHead">
      <div className="recSum">
        <div className="recSumTop">
          <span className="recName">{star}<b>{name}</b></span>
          <span className="recTag">{entityLabel}</span>
        </div>
        {former && <div className="recFormer">{former}</div>}
        {pins.length > 0 && (
          <div className="recPins">
            {pins.map((p) => (
              <button key={p.id} type="button" title="Open notes" onClick={onOpenNotes}><span aria-hidden="true">📌 </span>{p.text}</button>
            ))}
          </div>
        )}
        <div className="recDeal">
          <span className="lbl">The deal</span>
          {line.map((i) => <span key={i.key} style={i.color ? { color: i.color } : undefined}>{i.text}</span>)}
        </div>
      </div>
      {children}
      {assignDeal && (
        <div className="recMeta">
          Assigned to <AssignSelect deal={assignDeal} users={users} />
          {assignDeal.assignedToId && assignDeal.assignedAt && (
            <span>since {fmtD(assignDeal.assignedAt)}{assignedBy ? ` by ${assignedBy}` : ''}</span>
          )}
        </div>
      )}
    </div>
  );
};
