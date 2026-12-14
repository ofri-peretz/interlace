'use client';

import * as React from 'react';

/** A block that breaks the motion budget on purpose: a 600ms fade, reduced motion ignored. The motion lock must reject it. */
export function SlowFade() {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
  }, []);
  return <div ref={ref}>slow</div>;
}
