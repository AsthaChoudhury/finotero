// Hand a drafted message to the user's own WhatsApp or mail client. Nothing
// is sent from our server — see lib/messages.ts for the drafts and
// useLogMessage for the record of what was opened.

export type MailApp = 'gmail' | 'default';
const MAIL_KEY = 'finotero_mail_app';

export const mailApp = (): MailApp => {
  try { return localStorage.getItem(MAIL_KEY) === 'default' ? 'default' : 'gmail'; } catch { return 'gmail'; }
};
export const setMailApp = (v: MailApp) => { try { localStorage.setItem(MAIL_KEY, v); } catch { /* storage blocked */ } };

// Indian mobiles are stored as 10 digits; WhatsApp wants the country code.
export const waNumber = (raw: string | null | undefined) => {
  let n = (raw ?? '').replace(/\D/g, '');
  if (n.length === 11 && n.startsWith('0')) n = n.slice(1);
  if (n.length === 10) n = `91${n}`;
  return n.length >= 11 ? n : '';
};

export const whatsappUrl = (phone: string, text: string) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;

// Gmail's compose screen in the browser, or the computer's default mail app.
export const emailUrl = (to: string, subject: string, body: string, app: MailApp = mailApp()) => (app === 'gmail'
  ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  : `mailto:${to.split(',').map((x) => encodeURIComponent(x.trim())).join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);

// Must run inside the click handler, or the browser blocks the new tab.
export const openExternal = (url: string) => {
  if (url.startsWith('mailto:')) window.location.href = url;
  else window.open(url, '_blank', 'noopener');
};

export const copyText = async (text: string) => {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
};
