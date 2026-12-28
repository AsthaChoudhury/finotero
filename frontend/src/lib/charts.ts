import { isParked, stg } from '../types/pipeline';
import type { ApiApplication, ApiCompanyFacility } from './queries';

/** Round axis steps that cover the values and always include zero. */
export const axisTicks = (values: number[]): number[] => {
  const [min, max] = [Math.min(0, ...values), Math.max(0, ...values)];
  if (min === max) return [0, 1];
  const rough = (max - min) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find((m) => m * power >= rough * 0.999) ?? 10) * power;
  const first = Math.floor(min / step + 1e-9);
  const last = Math.ceil(max / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
};

/** Limits per lender, largest first: the sanctioned amount, or the outstanding one without it. */
export const limitsByLender = (list: Pick<ApiCompanyFacility, 'lender' | 'sanctioned' | 'outstanding'>[]): { label: string; value: number }[] => {
  const by = new Map<string, { label: string; value: number }>();
  list.forEach((f) => {
    const amount = f.sanctioned ?? f.outstanding;
    if (!amount) return;
    const key = f.lender.toLowerCase();
    by.set(key, { label: by.get(key)?.label ?? f.lender, value: (by.get(key)?.value ?? 0) + amount });
  });
  return [...by.values()].sort((a, b) => b.value - a.value);
};

export interface Slice { label: string; value: number; color: string }

/** Files per stage in stage order, with parked files together at the end. */
export const filesByStage = (files: Pick<ApiApplication, 'status'>[], order: readonly { id: string }[]): Slice[] => {
  const live = order.flatMap(({ id }) => {
    const n = files.filter((f) => f.status === id).length;
    return n ? [{ label: stg(id).short, value: n, color: stg(id).c }] : [];
  });
  const parked = files.filter((f) => isParked(f.status)).length;
  return parked ? [...live, { label: 'Declined or on hold', value: parked, color: '#8A93A0' }] : live;
};
