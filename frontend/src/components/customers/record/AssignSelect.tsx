import type { CSSProperties,FC } from 'react';
import type { ApiDeal,ApiUser } from '../../../lib/queries';
import { useUpdateDeal } from '../../../lib/mutations';

/** Admin only: who a deal is assigned to. */
export const AssignSelect: FC<{ deal: ApiDeal; users: ApiUser[] | undefined; style?: CSSProperties }> = ({ deal, users, style }) => {
  const updateDeal = useUpdateDeal();
  const agents = (users ?? []).filter((u) => u.role === 'AGENT' && u.isActive !== false);
  return (
    <select
      style={style} value={deal.assignedToId || ''} disabled={!users} aria-label="Assigned to"
      title={users ? undefined : 'Team list unavailable'}
      onChange={(e) => updateDeal.mutate({ deal, changes: { assignedToId: e.target.value || null } })}
    >
      <option value="">Unassigned</option>
      {agents.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
      {deal.assignedToId && !agents.some((u) => u.id === deal.assignedToId) && (
        <option value={deal.assignedToId}>{users?.find((u) => u.id === deal.assignedToId)?.name ?? 'Assigned'}</option>
      )}
    </select>
  );
};
