import { describe, expect, it } from 'vitest';

// @ts-expect-error -- plain .mjs build script, no type declarations
import { storyId } from '../../scripts/build-story-map.mjs';

/**
 * The story map ports Storybook's `toId(title, storyNameFromExport(name))`.
 * The port split a one-letter word before a capital wrongly (`OnABrandBand`
 * became `on-ab-rand-band`), so every id with such a name was dead.
 */
const CASES: Array<[string, string]> = [
  ['OnABrandBand', 'on-a-brand-band'],
  ['InAContentColumn', 'in-a-content-column'],
  ['CastAVote', 'cast-a-vote'],
  ['CTASection', 'cta-section'],
  ['Grid36', 'grid-36'],
  ['RTL', 'rtl'],
  ['Default', 'default'],
];

describe('build-story-map storyId', () => {
  it.each(CASES)('%s -> %s', (exportName, expected) => {
    expect(storyId('Blocks/X', exportName)).toBe(`blocks-x--${expected}`);
  });

  it("agrees with Storybook's own toId when it is installed", async () => {
    let csf: any;
    try {
      csf = await import('storybook/internal/csf');
    } catch {
      return;
    }
    for (const [exportName] of CASES) {
      expect(storyId('Blocks/X', exportName)).toBe(
        csf.toId('Blocks/X', csf.storyNameFromExport(exportName)),
      );
    }
  });
});
