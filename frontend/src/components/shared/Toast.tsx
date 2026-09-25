import { useEffect, useState, type FC } from 'react';

// Deliberately minimal: a module-level listener list rather than context,
// so any page can call showToast() without being wrapped in a provider.
// Matches the HTML's toast() — a single message, auto-dismisses.
type Listener = (msg: string | null) => void;
let listener: Listener | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export function showToast(message: string, ms = 3200) {
  if (timer) clearTimeout(timer);
  listener?.(message);
  timer = setTimeout(() => listener?.(null), ms);
}

export const Toast: FC = () => {
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    listener = setMsg;
    return () => { listener = null; };
  }, []);

  if (!msg) return null;
  return (
    <div className="toast">
      <span>{msg}</span>
    </div>
  );
};
