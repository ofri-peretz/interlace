import { useEffect } from 'react';
export function A({ on }: { on: () => void }) {
  useEffect(() => {
    window.addEventListener('resize', on);
  }, [on]);
  useEffect(() => {
    const id = setInterval(on, 1000);
    void id;
  }, [on]);
  return null;
}
