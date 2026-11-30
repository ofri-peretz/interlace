import * as React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Prose } from '../src/primitives/prose.js';

afterEach(cleanup);

// The cascade is Tailwind arbitrary variants on the wrapper, so the contract is its class string:
// each heading level carries a scroll margin that adds `--reading-offset` (a host's sticky header)
// to the 4rem it always had. With the variable unset it is 4rem, as before.
const LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

describe('Prose heading anchors', () => {
  it.each(LEVELS)('%s clears a sticky header that sets --reading-offset', (level) => {
    const { container } = render(<Prose>{React.createElement(level, { id: 'x' }, 'Heading')}</Prose>);
    const classes = container.querySelector('article')!.className.split(/\s+/);
    expect(classes).toContain(`[&_${level}]:scroll-mt-[calc(var(--reading-offset,0px)+4rem)]`);
  });

  it('keeps no fixed scroll margin that would ignore the offset', () => {
    const { container } = render(<Prose>text</Prose>);
    expect(container.querySelector('article')!.className).not.toMatch(/\]:scroll-mt-16(\s|$)/);
  });
});
