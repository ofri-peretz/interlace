import { FlowField } from "@interlace/ui/effects/flow-field";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

const meta = {
  title: "Effects/FlowField",
  component: FlowField,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Streams of particles that run in from the left, meet at a hub and branch out to the right, one colour per stream. " +
          "The hub leans lightly toward the pointer. The canvas is decorative (`aria-hidden`), sleeps out of view, and paints one still frame under reduced motion. " +
          "Colours are tokens; pass any CSS colour or `var(--token)`.",
      },
    },
  },
  render: (args) => (
    <div className="relative grid h-[28rem] place-items-center overflow-hidden bg-background">
      <FlowField {...args} />
      <p className="relative text-2xl font-semibold">
        Content sits above the flow
      </p>
    </div>
  ),
} satisfies Meta<typeof FlowField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = canvasElement.querySelector("canvas");
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expect(
      within(canvasElement).getByText("Content sits above the flow"),
    ).toBeVisible();
  },
};
export const Sparse: Story = { args: { particles: 5, duration: 11 } };
export const NoPointerFollow: Story = { args: { follow: 0 } };
export const TwoStreams: Story = {
  args: { colors: ["var(--chart-1)", "var(--chart-3)"] },
};
