'use client';
/* One live preview dialog per page (SitePreview.tsx), opened from any card below it: usePreview()(list, i, dev). */
import { createContext, useCallback, useContext, useRef } from 'react';
import { SitePreview, type SitePreviewHandle } from './SitePreview';
import type { SiteCard } from './types';

type Open = (list: SiteCard[], i: number, dev?: 'pc' | 'sp') => void;
const Ctx = createContext<Open>(() => {});
export const usePreview = () => useContext(Ctx);

export function PreviewProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<SitePreviewHandle>(null);
  const open = useCallback<Open>((list, i, dev) => ref.current?.open(list, i, dev), []);
  return (
    <Ctx.Provider value={open}>
      {children}
      <SitePreview ref={ref} />
    </Ctx.Provider>
  );
}
