// Opens the "New customer" form (hosted once, in AppLayout) from any page's
// top bar, optionally with a name already typed.
type Listener = (name: string) => void;
let listener: Listener | null = null;

export function openNewCustomer(name = '') {
  listener?.(name);
}

export function setNewCustomerOpener(fn: Listener | null) {
  listener = fn;
}
