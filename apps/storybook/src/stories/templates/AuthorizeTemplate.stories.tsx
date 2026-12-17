import type { Meta, StoryObj } from "@storybook/react-vite";
import { AuthorizeTemplate } from "@interlace/ui/templates/authorize-template";
import { expect, fn, userEvent, within } from "storybook/test";

const meta = {
  title: "Templates/AuthorizeTemplate",
  component: AuthorizeTemplate,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The consent page of an app hand-off: who is signed in, which organisation and project the access applies to, what is granted (a `ScopeMatrix`), where the browser goes next, and Cancel / Authorize.",
      },
    },
  },
  args: {
    "data-testid": "authorize",
    title: "Authorize the CLI",
    account: "Signed in as dev@example.com",
    orgs: [
      { value: "acme", label: "Acme" },
      { value: "globex", label: "Globex" },
    ],
    org: "acme",
    projects: [{ value: "site", label: "Marketing site" }],
    project: "site",
    orgAction: (
      <a href="#new-org" className="text-primary underline">
        Create organisation
      </a>
    ),
    groups: [
      {
        id: "repos",
        label: "Repositories",
        permissions: [{ id: "c", label: "Contents" }],
      },
      { id: "checks", label: "Checks" },
    ],
    redirectNote: "After you authorize, you return to your terminal.",
    onAuthorize: fn(),
    onCancel: fn(),
  },
} satisfies Meta<typeof AuthorizeTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId("authorize-scope-repos-read"));
    await userEvent.click(canvas.getByTestId("authorize-authorize"));
    await expect(args.onAuthorize).toHaveBeenCalledTimes(1);
    await userEvent.click(canvas.getByTestId("authorize-cancel"));
    await expect(args.onCancel).toHaveBeenCalledTimes(1);
  },
};
