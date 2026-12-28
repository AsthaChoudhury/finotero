import { useCompanyStars } from './queries';
import { useSaveStarOrder, useToggleStar } from './mutations';

const NONE: string[] = [];

/** The signed-in user's starred customers. Until `ready`, the list is empty and must not be saved back. */
export const useStars = () => {
  const starsQ = useCompanyStars();
  const toggleStar = useToggleStar();
  const saveOrder = useSaveStarOrder();
  const stars = starsQ.data ?? NONE;
  return {
    stars,
    ready: starsQ.data !== undefined,
    toggle: (companyId: string) => toggleStar.mutate({ companyId, on: !stars.includes(companyId) }),
    setOrder: (next: string[]) => { if (starsQ.data && next !== stars) saveOrder.mutate(next); },
  };
};
