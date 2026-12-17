/** AuthorizeTemplate: consent page wiring: selects, scope, Cancel / Authorize. */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AuthorizeTemplate,
  MIN_VIEWPORT,
} from "../src/templates/authorize-template.js";

afterEach(cleanup);

const props = {
  "data-testid": "a",
  title: "Authorize the app",
  account: "Signed in as dev",
  orgs: [{ value: "o1", label: "Acme" }],
  projects: [{ value: "p1", label: "Site" }],
  groups: [{ id: "repos", label: "Repositories" }],
  redirectNote: "You will return to your terminal.",
} as const;

describe("AuthorizeTemplate", () => {
  it("renders account, both selects, scope matrix and redirect note", () => {
    render(
      <AuthorizeTemplate
        {...props}
        org="o1"
        project="p1"
        orgAction={<a href="#new">Create</a>}
      />,
    );
    expect(screen.getByTestId("a").getAttribute("data-min-viewport")).toBe(
      String(MIN_VIEWPORT),
    );
    expect(screen.getByText("Signed in as dev")).toBeTruthy();
    expect(screen.getByTestId("a-org").textContent).toContain("Acme");
    expect(screen.getByTestId("a-project").textContent).toContain("Site");
    expect(screen.getByTestId("a-scope")).toBeTruthy();
    expect(screen.getByText("Create")).toBeTruthy();
    expect(screen.getByText("You will return to your terminal.")).toBeTruthy();
  });

  it("fires Cancel and Authorize, and reports scope changes", async () => {
    const user = userEvent.setup();
    const [onCancel, onAuthorize, onScopeChange] = [vi.fn(), vi.fn(), vi.fn()];
    render(
      <AuthorizeTemplate
        {...props}
        onCancel={onCancel}
        onAuthorize={onAuthorize}
        onScopeChange={onScopeChange}
      />,
    );
    await user.click(screen.getByTestId("a-scope-repos-read"));
    expect(onScopeChange).toHaveBeenCalledWith({ repos: "read" });
    await user.click(screen.getByTestId("a-cancel"));
    await user.click(screen.getByTestId("a-authorize"));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onAuthorize).toHaveBeenCalledTimes(1);
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <AuthorizeTemplate {...props} org="o1" project="p1" />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
