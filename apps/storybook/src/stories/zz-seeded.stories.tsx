import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = { title: 'Bench/Seeded' } satisfies Meta;
export default meta;

export const Violations: StoryObj = {
  render: () => (
    <div>
      <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      <p style={{ color: '#999', background: '#fff' }}>Low contrast text</p>
      <div style={{ width: 700 }}>Too wide for a phone</div>
      <button type="button" style={{ outline: 'none', border: 0, boxShadow: 'none' }}>
        No focus ring
      </button>
    </div>
  ),
};
