// Opens the customer message composer (hosted once, in AppLayout) from
// anywhere — the assistant's "whatsapp Acme docs", for one.
export interface ComposeTarget { companyId: string; kind?: 'docs' | 'status' | 'nudge'; channel?: 'whatsapp' | 'email' }
type Listener = (t: ComposeTarget) => void;
let listener: Listener | null = null;

export function openCompose(t: ComposeTarget) {
  listener?.(t);
}

export function setComposeOpener(fn: Listener | null) {
  listener = fn;
}
