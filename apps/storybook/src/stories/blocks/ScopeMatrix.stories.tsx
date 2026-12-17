import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  ScopeMatrix,
  type ScopeGroup,
} from "@interlace/ui/patterns/scope-matrix";
import { expect, fn, userEvent, within } from "storybook/test";

const GROUPS: ScopeGroup[] = [
  {
    id: "repos",
    label: "Repositories",
    permissions: [
      { id: "contents", label: "Contents" },
      { id: "meta", label: "Metadata" },
    ],
  },
  {
    id: "checks",
    label: "Checks",
    permissions: [{ id: "runs", label: "Check runs" }],
  },
  { id: "profile", label: "Profile" },
];

const meta = {
  title: "Blocks/ScopeMatrix",
  component: ScopeMatrix,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The permission step of a consent screen: a row per group with No access / Read / Write, a permission count, and rows that open to list what the group holds. " +
          "`value` is a record keyed by group id, controlled with `onValueChange` or left to `defaultValue`. The words come from `labels`.",
      },
    },
  },
  args: { "data-testid": "scope", groups: GROUPS },
} satisfies Meta<typeof ScopeMatrix>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { onValueChange: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId("scope-repos-write"));
    await expect(args.onValueChange).toHaveBeenCalledWith({ repos: "write" });
    await expect(canvas.getByTestId("scope-repos")).toHaveAttribute(
      "data-level",
      "write",
    );
  },
};

export const ExpandAll: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId("scope-expand-all"));
    await expect(canvas.getByText("Check runs")).toBeVisible();
    await expect(canvas.getByTestId("scope-repos-toggle")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
};

export const Preset: Story = {
  args: { defaultValue: { repos: "read", checks: "write" } },
};
