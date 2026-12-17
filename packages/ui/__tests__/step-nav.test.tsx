/**
 * StepNav: where the reader is in a setup flow. Locks the current step for
 * assistive tech, every state in words, and that only finished steps go back.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MIN_VIEWPORT, StepNav, type StepNavStep } from '../src/patterns/step-nav.js';

afterEach(cleanup);

const STEPS: StepNavStep[] = [
  { id: 'a', title: 'Install', status: 'complete' },
  { id: 'b', title: 'Configure', status: 'skipped', optional: true },
  { id: 'c', title: 'Verify', status: 'current' },
  { id: 'd', title: 'Agent', status: 'upcoming' },
];

describe('StepNav', () => {
  it('is a nav of an ordered list, current step marked', () => {
    const { container } = render(<StepNav aria-label="Setup" steps={STEPS} />);
    const nav = screen.getByRole('navigation', { name: 'Setup' });
    expect(nav?.getAttribute('data-min-viewport')).toBe(String(MIN_VIEWPORT));
    expect(container.querySelector('ol')).not.toBeNull();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[2]?.getAttribute('aria-current')).toBe('step');
    expect(items.filter((li) => li.hasAttribute('aria-current'))).toHaveLength(1);
  });

  it('says each state in words, and the labels are replaceable', () => {
    render(<StepNav steps={STEPS} labels={{ upcoming: 'Pending' }} />);
    expect(screen.getByText('Install').closest('li')?.textContent).toContain('Completed');
    expect(screen.getByText('Configure').closest('li')?.textContent).toContain('Skipped');
    expect(screen.getByText('Configure').closest('li')?.textContent).toContain('Optional');
    expect(screen.getByText('Agent').closest('li')?.textContent).toContain('Pending');
  });

  it('has no buttons without onStepChange', () => {
    render(<StepNav steps={STEPS} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('makes only complete and skipped steps buttons that go back', async () => {
    const user = userEvent.setup();
    const onStepChange = vi.fn();
    render(<StepNav steps={STEPS} onStepChange={onStepChange} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    await user.click(buttons[1]!);
    expect(onStepChange).toHaveBeenCalledWith('b');
    buttons[0]!.focus();
    await user.keyboard('{Enter}');
    expect(onStepChange).toHaveBeenLastCalledWith('a');
  });

  it('has no axe violations', async () => {
    const { container } = render(<StepNav aria-label="Setup" steps={STEPS} onStepChange={() => {}} />);
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
