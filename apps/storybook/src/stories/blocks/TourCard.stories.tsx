import type { Meta, StoryObj } from "@storybook/react-vite";
import { TourCard, TourChip } from "@interlace/ui/patterns/tour-card";
import { Button } from "@interlace/ui/primitives/button";
import { Keyboard } from "lucide-react";
import { expect, fn, userEvent, within } from "storybook/test";

const meta = {
  title: "Blocks/TourCard",
  component: TourCard,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "One step of a product tour: a stage fills the frame and a card sits at its bottom edge with a heading (one word can be highlighted), a lead, and Back / Skip / Continue. " +
          "With `requireAction`, Continue waits until the stage calls `markDone`; a new `step` starts locked again.",
      },
    },
  },
  args: {
    "data-testid": "tour",
    title: "Watch your data flow",
    highlight: "flow",
    lead: (
      <>
        Press{" "}
        <TourChip>
          <Keyboard aria-hidden />K
        </TourChip>{" "}
        to search from anywhere.
      </>
    ),
    stage: <div className="size-full bg-muted" />,
    onBack: fn(),
    onSkip: fn(),
    onContinue: fn(),
  },
} satisfies Meta<typeof TourCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId("tour-continue"));
    await expect(args.onContinue).toHaveBeenCalledTimes(1);
  },
};

export const GatedOnAction: Story = {
  args: {
    requireAction: true,
    actionHint: "Try the sample first.",
    stage: ({ markDone }) => (
      <div className="grid size-full place-items-center bg-muted">
        <Button data-testid="tour-sample" onClick={markDone}>
          Run sample
        </Button>
      </div>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId("tour-continue")).toBeDisabled();
    await userEvent.click(canvas.getByTestId("tour-sample"));
    await expect(canvas.getByTestId("tour-continue")).toBeEnabled();
  },
};
