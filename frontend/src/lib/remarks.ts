/** Adds an update after the existing remarks, stamped DD/MM. Blank updates change nothing. */
export const appendRemark = (existing: string | null, update: string, now = new Date()): string | null => {
  const text = update.trim();
  if (!text) return existing;
  const stamp = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`;
  const before = existing?.trimEnd();
  return `${before ? `${before} ` : ''}${stamp}: ${text}`;
};
