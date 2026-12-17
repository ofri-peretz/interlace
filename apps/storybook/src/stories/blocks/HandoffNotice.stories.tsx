import type { Meta, StoryObj } from "@storybook/react-vite";
import { HandoffNotice } from "@interlace/ui/patterns/handoff-notice";
import { expect, within } from "storybook/test";

const meta = {
  title: "Blocks/HandoffNotice",
  component: HandoffNotice,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'The "done here, carry on over there" screen: a finished step in the browser that points back to the terminal or the app, with the next command in a copyable block when there is one.',
      },
    },
  },
  args: {
    "data-testid": "handoff",
    title: "You are connected",
    children: "Close this tab and return to your terminal to carry on.",
  },
} satisfies Meta<typeof HandoffNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("heading", { name: "You are connected" }),
    ).toBeVisible();
  },
};

export const WithCommand: Story = {
  args: { command: "npx interlace add button" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByTestId("handoff-command"),
    ).toHaveTextContent("npx interlace add button");
  },
};
