import * as React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { RankChoices, RankResults } from '@interlace/ui/games/ranking';
import { tallyRankings } from '@interlace/ui/games/ranking-model';
import { withRtl } from '@/decorators';

// Neutral options, so the demo makes no claim about anyone.
const OPTIONS = [
  { id: 'tests', label: 'Faster tests' },
  { id: 'errors', label: 'Clearer error messages' },
  { id: 'docs', label: 'Better docs' },
  { id: 'deps', label: 'Fewer dependencies' },
  { id: 'plugin', label: 'A new editor plugin' },
];
const IDS = OPTIONS.map((o) => o.id);
const ROOM: Record<string, string[]> = {
  a: ['tests', 'errors', 'plugin', 'docs', 'deps'],
  b: ['errors', 'tests', 'deps', 'plugin', 'docs'],
  c: ['deps', 'tests', 'docs', 'errors', 'plugin'],
  d: ['tests', 'plugin', 'errors', 'deps', 'docs'],
  e: ['docs', 'tests', 'errors', 'plugin', 'deps'],
};

const meta = {
  title: 'Games/Ranking',
  component: RankChoices,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A room ranks the same items by preference. `RankChoices` is the phone: a seeded starting order, rows moved with up and down buttons or the arrow keys on each handle, each move announced. `RankResults` is the screen: the room’s order with each item’s average place.\n\n' +
          '**The model.** `games/ranking-model` tallies everyone’s order into the room’s (`tallyRankings`) and says how much people agree (`roomAgreement`). For a round with a right order, use `OrderGame`.\n\n' +
          '**Motion.** Moved rows glide (250ms); the room’s rows glide as answers arrive. Under reduced motion they jump.',
      },
    },
  },
  args: {
    question: 'What should the team improve first?',
    options: OPTIONS,
    seed: 'demo',
    onSend: fn(),
  },
  render: (args) => (
    <div className="max-w-96">
      <RankChoices {...args} />
    </div>
  ),
} satisfies Meta<typeof RankChoices>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A phone, ready to rank. */
export const Default: Story = {};

/** Move by keyboard, then send. */
export const Keyboard: Story = {
  args: { defaultOrder: IDS },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('button', { name: /^Fewer dependencies, 4 of 5/ }).focus();
    await userEvent.keyboard('{Home}');
    await userEvent.click(canvas.getByRole('button', { name: 'Send my order' }));
    await expect(args.onSend).toHaveBeenCalledWith(['deps', 'tests', 'errors', 'docs', 'plugin']);
  },
};

/** The room's order on a shared screen; add a person to watch it change. */
export const RoomResults: Story = {
  render: function Render() {
    const [room, setRoom] = React.useState(ROOM);
    const { items } = tallyRankings(room, IDS);
    return (
      <div className="grid max-w-112 gap-4">
        <button
          type="button"
          className="justify-self-start text-sm underline"
          onClick={() =>
            setRoom((r) => ({
              ...r,
              [`n${Object.keys(r).length}`]: ['plugin', 'deps', 'docs', 'errors', 'tests'],
            }))
          }
        >
          Someone puts the plugin first
        </button>
        <RankResults items={items} options={OPTIONS} size="stage" locale="en-US" />
      </div>
    );
  },
};

/** Right to left. */
export const RightToLeft: Story = { decorators: [withRtl] };
