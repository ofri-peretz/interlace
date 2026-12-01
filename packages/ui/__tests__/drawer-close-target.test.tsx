/**
 * The drawer's corner close button is a touch target, so it must be at least
 * 44x44 CSS px (size-11 = 2.75rem), not the 16px icon it wraps.
 */
import * as React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Drawer, DrawerContent, DrawerTitle } from '../src/primitives/drawer.js';

afterEach(cleanup);

describe('drawer close-x tap target', () => {
  it('is size-11 (44px) and centres its icon', () => {
    render(
      <Drawer open>
        <DrawerContent>
          <DrawerTitle>Filters</DrawerTitle>
        </DrawerContent>
      </Drawer>,
    );
    const close = document.querySelector('[data-slot="drawer-close-x"]');
    expect(close).not.toBeNull();
    const tokens = (close?.className ?? '').split(/\s+/);
    expect(tokens).toContain('size-11');
    expect(tokens).toContain('inline-flex');
    expect(tokens).toContain('items-center');
    expect(tokens).toContain('justify-center');
    expect(tokens).not.toContain('top-4');
  });
});
