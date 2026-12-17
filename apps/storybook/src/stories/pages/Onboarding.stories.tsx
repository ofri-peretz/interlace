import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@interlace/ui/badge";
import { Button } from "@interlace/ui/button";
import { CodeBlock } from "@interlace/ui/code-block";
import { Celebrate, CelebrateCheck } from "@interlace/ui/effects/celebrate";
import { GridField } from "@interlace/ui/effects/grid-field";
import { Marker, type MarkerTone } from "@interlace/ui/effects/marker";
import { Swap } from "@interlace/ui/effects/presence";
import { StaggerList } from "@interlace/ui/effects/stagger-list";
import { ListenStatus } from "@interlace/ui/patterns/listen-status";
import * as React from "react";
import { expect, userEvent, within } from "storybook/test";

/**
 * There is no `Onboarding` component: this composes a product tour out of DS parts, the way
 * packages/ui/docs/onboarding-breakdown.md lays it out. A dotted stage on top, one card below.
 * Each tour step asks for one small action (the pill); doing it plays that step's result on the
 * stage and unlocks Continue. The last screen is the only real setup: one command to paste.
 */
type Finding = { level: "P0" | "P1" | "P2"; text: string };

const SEVERITY = { P0: "destructive", P1: "warning", P2: "secondary" } as const;

const STEPS: ReadonlyArray<{
  id: string;
  before: string;
  mark: string;
  tone: MarkerTone;
  lead: string;
  action: string;
  result: string | Finding[];
}> = [
  {
    id: "connect",
    before: "Connect your ",
    mark: "repository",
    tone: "highlight",
    lead: "Every pull request is checked before it merges. Try it on the history you already have.",
    action: "Scan the last 20 pull requests",
    result: [
      { level: "P1", text: "Token logged in a debug branch" },
      { level: "P2", text: "Unpinned action in the release workflow" },
      { level: "P2", text: "Wide CORS origin on the preview API" },
    ],
  },
  {
    id: "ask",
    before: "Ask with ",
    mark: "your agent",
    tone: "primary",
    lead: "Point your coding agent at the findings and ask in plain words.",
    action: "Which change added the most risk?",
    result:
      "The release workflow change: it runs an unpinned action with write access to the repository.",
  },
  {
    id: "prioritize",
    before: "Turn noise into ",
    mark: "ranked findings",
    tone: "highlight",
    lead: "Findings are ranked by what an attacker could reach, so the first one is the one to fix.",
    action: "Rank this week’s findings",
    result: [
      { level: "P0", text: "Secret readable from forked pull requests" },
      { level: "P1", text: "Token logged in a debug branch" },
      { level: "P2", text: "Wide CORS origin on the preview API" },
    ],
  },
  {
    id: "verify",
    before: "Fix it and ",
    mark: "verify it worked",
    tone: "primary",
    lead: "Push the fix and the same check runs again on it.",
    action: "Re-run on the fix",
    result: "Re-checked the fix: the P0 is gone and nothing new was found.",
  },
];

function StageResult({ result }: { result: string | Finding[] }) {
  if (typeof result === "string") {
    return (
      <p className="max-w-prose rounded-xl border bg-card p-4 text-sm shadow-sm">
        {result}
      </p>
    );
  }
  return (
    <StaggerList gap="sm" className="w-full max-w-prose">
      {result.map((finding) => (
        <li
          key={finding.text}
          className="flex items-center gap-4 rounded-xl border bg-card p-4 text-sm shadow-sm"
        >
          <Badge variant={SEVERITY[finding.level]}>{finding.level}</Badge>
          {finding.text}
        </li>
      ))}
    </StaggerList>
  );
}

/** Celebrate skips its first render, so the done state fires it once it has mounted. */
function DoneMoment() {
  const [play, setPlay] = React.useState(0);
  React.useEffect(() => setPlay(1), []);
  return (
    <div className="flex flex-col items-center gap-4">
      <Celebrate play={play} tone="success">
        <CelebrateCheck size="lg" />
      </Celebrate>
      <Button>Open the dashboard</Button>
    </div>
  );
}

function FirstRun({ onBack }: { onBack: () => void }) {
  const [heard, setHeard] = React.useState(false);
  return (
    <div className="flex w-full max-w-prose flex-col items-center gap-4 text-center">
      <h2 className="text-3xl font-semibold tracking-tight">
        {heard ? (
          "You are set up."
        ) : (
          <>
            Run your <Marker tone="highlight">first scan</Marker>
          </>
        )}
      </h2>
      {heard ? (
        <DoneMoment />
      ) : (
        <>
          <div className="w-full text-start">
            <CodeBlock language="bash">{"npx example-cli init"}</CodeBlock>
          </div>
          <p className="text-muted-foreground">
            Run this in your project folder. It walks you through the rest.
          </p>
          <ListenStatus status="waiting">
            Waiting for the first run
          </ListenStatus>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onBack}>
              Back
            </Button>
            <Button variant="outline" onClick={() => setHeard(true)}>
              Simulate the first run
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Onboarding() {
  const [at, setAt] = React.useState(0);
  const [tried, setTried] = React.useState<string[]>([]);
  const step = STEPS[at];

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-muted/40">
      <GridField
        mark="dots"
        lit={0}
        fade="radial"
        className="absolute inset-0 -z-10"
      />
      <header className="flex justify-end p-4">
        <Button variant="link" onClick={() => setAt(STEPS.length)}>
          Skip for now →
        </Button>
      </header>

      {step ? (
        <>
          <Swap
            swapKey={`${step.id}-${tried.includes(step.id)}`}
            effect="rise"
            className="flex flex-1 items-center justify-center px-4"
          >
            {tried.includes(step.id) ? (
              <StageResult result={step.result} />
            ) : (
              <button
                type="button"
                onClick={() => setTried((ids) => [...ids, step.id])}
                className="rounded-xl border bg-card px-4 py-2 text-sm shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-pulse"
              >
                {step.action}
              </button>
            )}
          </Swap>

          <section
            aria-label="Tour"
            className="mx-4 mb-8 rounded-2xl border bg-card p-6 shadow-lg sm:mx-auto sm:w-full sm:max-w-prose"
          >
            <Swap
              swapKey={step.id}
              effect="slide"
              className="flex flex-col gap-2"
            >
              <h2 className="text-2xl font-semibold tracking-tight">
                {step.before}
                <Marker tone={step.tone}>{step.mark}</Marker>
              </h2>
              <p className="text-muted-foreground">{step.lead}</p>
            </Swap>
            <div className="mt-6 flex items-center gap-2">
              {at > 0 ? (
                <Button variant="ghost" onClick={() => setAt(at - 1)}>
                  Back
                </Button>
              ) : null}
              <span className="flex-1" />
              <Button variant="outline" onClick={() => setAt(at + 1)}>
                Skip
              </Button>
              <Button
                onClick={() => setAt(at + 1)}
                disabled={!tried.includes(step.id)}
              >
                Continue
              </Button>
            </div>
          </section>
        </>
      ) : (
        <div className="flex flex-1 items-center justify-center px-4 pb-16">
          <FirstRun onBack={() => setAt(STEPS.findIndex((s) => s.id === "verify"))} />
        </div>
      )}
    </div>
  );
}

const meta = {
  title: "Pages/Onboarding",
  component: Onboarding,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "A product tour composed from Interlace parts: a GridField stage, Swap, Marker, " +
          "StaggerList and Badge, then CodeBlock, ListenStatus and Celebrate for the one setup step.",
      },
    },
  },
} satisfies Meta<typeof Onboarding>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Click through it yourself: try each step's action to unlock Continue. */
export const Interactive: Story = {};

/** The same tour driven by a play function: the regression test, so it ends set up. */
export const Flow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const step of STEPS) {
      await expect(
        await canvas.findByRole("button", { name: "Continue" }),
      ).toBeDisabled();
      await userEvent.click(
        await canvas.findByRole("button", { name: step.action }),
      );
      await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
    }
    await expect(await canvas.findByRole("status")).toHaveTextContent(
      "Waiting for the first run",
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Simulate the first run" }),
    );
    await expect(
      await canvas.findByRole("heading", { name: "You are set up." }),
    ).toBeInTheDocument();
  },
};
