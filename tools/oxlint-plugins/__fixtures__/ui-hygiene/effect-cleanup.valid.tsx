import { useEffect } from 'react';
export function A({ on }: { on: () => void }) {
  useEffect(() => {
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, [on]);
  useEffect(() => {
    on();
  }, [on]);
  return null;
}
