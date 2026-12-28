import { STAGES, fmtA, isParked, stg } from '../types/pipeline';
import type { ApiApplication } from './queries';

type DatedFile = Pick<ApiApplication, 'status' | 'stageAt' | 'loginDate' | 'outcomeDate'>;
type GlanceFile = DatedFile & Pick<ApiApplication, 'id' | 'lenderId' | 'lenderName' | 'loggedAmount' | 'sanctionedAmount'>;

const time = (s: string | null) => (s ? new Date(s).getTime() || 0 : 0);
const stageIndex = (id: string) => STAGES.findIndex((s) => s.id === id);

/** The latest dated event on a file, or null. Edits do not count as activity. */
export const lastActivity = (a: DatedFile): string | null =>
  [a.stageAt, a.outcomeDate, a.loginDate].reduce<string | null>((m, d) => (time(d) > time(m) ? d : m), null);

const byProgress = (x: DatedFile, y: DatedFile) =>
  stageIndex(y.status) - stageIndex(x.status) || time(lastActivity(y)) - time(lastActivity(x));

/** Active files first, most advanced at the top; parked files are kept apart. */
export const splitLenderFiles = <T extends DatedFile>(files: T[]): { active: T[]; parked: T[] } => ({
  active: files.filter((a) => !isParked(a.status)).sort(byProgress),
  parked: files.filter((a) => isParked(a.status)).sort(byProgress),
});

export interface GlanceTile { key: string; label: string; value: string; note: string }

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const cr = (v: number) => `₹${fmtA(v)} Cr`;
const countLenders = (files: GlanceFile[]) => new Set(files.flatMap((a) => a.lenderId ?? [])).size;

/** The at-a-glance figures. A figure with nothing on file is left out. */
export const lenderGlance = (files: GlanceFile[]): GlanceTile[] => {
  if (!files.length) return [];
  const { active, parked } = splitLenderFiles(files);
  const lenders = countLenders(active);
  const unassigned = active.filter((a) => !a.lenderId).length;
  const tiles: GlanceTile[] = [{
    key: 'active', label: 'Active lenders', value: String(lenders),
    note: [
      active.length !== lenders && plural(active.length, 'file'),
      unassigned && `${unassigned} with no lender set`,
      parked.length && `${parked.length} declined or on hold`,
    ].filter(Boolean).join(' · '),
  }];
  const best = active[0];
  if (best) tiles.push({ key: 'best', label: 'Furthest along', value: stg(best.status).short, note: best.lenderName || 'Unassigned' });
  const sanctioned = files.filter((a) => Number(a.sanctionedAmount) > 0);
  if (sanctioned.length) {
    tiles.push({
      key: 'sanctioned', label: 'Sanctioned', value: cr(sanctioned.reduce((s, a) => s + Number(a.sanctionedAmount), 0)),
      note: plural(sanctioned.length, 'file'),
    });
  }
  const asked = active.filter((a) => Number(a.loggedAmount) > 0);
  if (asked.length) {
    tiles.push({
      key: 'asked', label: 'Asked, active files', value: cr(asked.reduce((s, a) => s + Number(a.loggedAmount), 0)),
      note: `across ${plural(asked.length, 'file')}`,
    });
  }
  return tiles;
};
