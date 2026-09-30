import type { FC } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { IconSpark, IconRefresh, IconPlus } from '../icons/icon';
import { showToast } from './Toast';
import { openAssistant } from '../../lib/assistantBus';
import { openNewCustomer } from '../../lib/newCustomerBus';

interface CommonActionsProps {
  onAssistant?: () => void;
  onRefresh?: () => void;
  onNewCustomer?: () => void;
}

// The three buttons that appear in every screen's top bar (Assistant,
// Refresh, New customer) — pulled out once duplication showed up across
// Customers and Deals, so every other page reuses this instead of
// re-typing the same three buttons. onAssistant defaults to opening the
// real Assistant panel (via the shared bus) so every existing call site
// gets it for free, without needing to be touched.
// Refresh reloads everything from the server (others' changes included);
// New customer opens the shared form.
export const CommonActions: FC<CommonActionsProps> = ({ onAssistant = openAssistant, onRefresh, onNewCustomer = () => openNewCustomer() }) => {
  const qc = useQueryClient();
  const refresh = onRefresh ?? (async () => { await qc.invalidateQueries(); showToast('Up to date'); });
  return (
    <>
      <button className="btn" title="Assistant — ⌘J" onClick={onAssistant}><IconSpark />Assistant</button>
      <button className="btn" title="Reload the latest from the server" onClick={refresh}><IconRefresh />Refresh</button>
      <button className="btn pri" onClick={onNewCustomer}><IconPlus />New customer</button>
    </>
  );
};
