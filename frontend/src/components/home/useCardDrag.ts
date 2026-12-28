import { useState, type DragEvent } from 'react';

type Mark = { id: string; cls: 'dropL' | 'dropR' | 'dropA' | 'dropB' };

/** Drag one customer card before or after another. Cards side by side split left/right, stacked ones top/bottom. */
export const useCardDrag = (enabled: boolean, onDrop: (dragId: string, targetId: string, after: boolean) => void) => {
  const [dragId, setDragId] = useState<string | null>(null);
  const [mark, setMark] = useState<Mark | null>(null);
  const end = () => { setDragId(null); setMark(null); };

  const markFor = (e: DragEvent<HTMLElement>, id: string): Mark => {
    const r = e.currentTarget.getBoundingClientRect();
    const grid = e.currentTarget.parentElement?.getBoundingClientRect().width ?? r.width;
    if (r.width < grid * 0.6) return { id, cls: e.clientX > r.left + r.width / 2 ? 'dropR' : 'dropL' };
    return { id, cls: e.clientY > r.top + r.height / 2 ? 'dropB' : 'dropA' };
  };

  return {
    markClass: (id: string) => (mark?.id === id ? mark.cls : ''),
    cardProps: (id: string) => ({
      draggable: enabled,
      onDragStart: (e: DragEvent<HTMLElement>) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', '');
        setDragId(id);
      },
      onDragOver: (e: DragEvent<HTMLElement>) => {
        if (!dragId) return;
        e.preventDefault();
        const next = dragId === id ? null : markFor(e, id);
        if (next?.id !== mark?.id || next?.cls !== mark?.cls) setMark(next);
      },
      onDrop: (e: DragEvent<HTMLElement>) => {
        if (!dragId) return;
        e.preventDefault();
        const { cls } = markFor(e, id);
        if (dragId !== id) onDrop(dragId, id, cls === 'dropR' || cls === 'dropB');
        end();
      },
      onDragEnd: end,
    }),
  };
};
