/**
 * A label that wraps onto a second line (WhyLikeDis, /sessions at 320px)
 * must not collapse onto itself: `leading-none` is line-height 1, so two
 * wrapped lines touch. Label and FieldLabel use `leading-snug` instead.
 */
import { render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import { Field, FieldLabel } from '../src/primitives/form.js';
import { Label } from '../src/primitives/label.js';

const tokens = (el: HTMLElement) => el.className.split(/\s+/);

describe('label line-height', () => {
  it('Label keeps wrapped lines apart', () => {
    render(<Label>Which session do you want to book?</Label>);
    const cls = tokens(screen.getByText(/which session/i));
    expect(cls).not.toContain('leading-none');
    expect(cls).toContain('leading-snug');
  });

  it('FieldLabel keeps wrapped lines apart', () => {
    render(
      <Field>
        <FieldLabel>Which session do you want to book?</FieldLabel>
      </Field>,
    );
    const cls = tokens(screen.getByText(/which session/i));
    expect(cls).not.toContain('leading-none');
    expect(cls).toContain('leading-snug');
  });

  it('a caller can still override the leading', () => {
    render(<Label className="leading-tight">x</Label>);
    expect(tokens(screen.getByText('x'))).toContain('leading-tight');
  });
});
