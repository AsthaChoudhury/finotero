import type { FC } from 'react';
import { IconSpark, IconRefresh, IconPlus } from '../icons/icon';

interface CommonActionsProps {
  onAssistant?: () => void;
  onRefresh?: () => void;
  onNewCustomer?: () => void;
}

// The three buttons that appear in every screen's top bar (Assistant,
// Refresh, New customer) — pulled out once duplication showed up across
// Customers and Deals, so every other page reuses this instead of
// re-typing the same three buttons.
export const CommonActions: FC<CommonActionsProps> = ({ onAssistant, onRefresh, onNewCustomer }) => (
  <>
    <button className="btn" title="Assistant — ⌘J" onClick={onAssistant}><IconSpark />Assistant</button>
    <button className="btn" title="Pull new documents from your connected sources" onClick={onRefresh}><IconRefresh />Refresh</button>
    <button className="btn pri" onClick={onNewCustomer}><IconPlus />New customer</button>
  </>
);
