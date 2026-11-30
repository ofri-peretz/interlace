import * as React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Podium } from '../src/games/podium.js';
import { Standings } from '../src/games/standings.js';

// Two 24-character names with no spaces that share their first 12 characters.
// An ellipsis at 320px shows both as "Alexandrina-M…": the same name twice.
const LONG_A = 'Alexandrina-Montgomery-A';
const LONG_B = 'Alexandrina-Montgomery-B';

const entries = [
  { id: 'a', name: LONG_A, score: 900, gained: 100 },
  { id: 'b', name: LONG_B, score: 800, gained: 100 },
  { id: 'c', name: 'Kim', score: 700, gained: 100 },
  { id: 'd', name: LONG_A + '-rest', score: 600, gained: 100 },
];

afterEach(cleanup);

const classes = (el: Element | null) => {
  expect(el).not.toBeNull();
  return el!.className.split(/\s+/);
};

/** Names must wrap: no ellipsis and a wrap rule on the name itself. */
const wraps = (el: Element | null) => {
  const cls = classes(el);
  expect(cls).not.toContain('truncate');
  expect(cls).not.toContain('text-ellipsis');
  expect(cls).not.toContain('whitespace-nowrap');
  expect(cls).toContain('wrap-anywhere');
};

describe('Long names wrap instead of truncating', () => {
  it('Podium: the top three wrap', () => {
    const { container } = render(<Podium entries={entries} animate={false} />);
    const names = container.querySelectorAll('[data-slot="podium-name"]');
    expect(names).toHaveLength(3);
    names.forEach(wraps);
  });

  it('Podium: "Everyone else" wraps and can shrink so the score keeps its room', () => {
    const { container } = render(<Podium entries={entries} animate={false} />);
    const rest = container.querySelector('[data-slot="podium-rest-name"]');
    expect(rest?.textContent).toBe(LONG_A + '-rest');
    wraps(rest);
    expect(classes(rest)).toContain('min-w-0');
  });

  it('Standings: the reveal wraps and can shrink', () => {
    const { container } = render(<Standings caption="After round 1" entries={entries} animate={false} />);
    const names = container.querySelectorAll('[data-slot="standings-name-text"]');
    expect(names).toHaveLength(4);
    names.forEach(wraps);
    names.forEach((n) => expect(classes(n)).toContain('min-w-0'));
  });
});
