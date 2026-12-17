import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@interlace/ui/button';
import { ChoiceCard, ChoiceCardGroup } from '@interlace/ui/choice-card';
import { CodeBlock } from '@interlace/ui/code-block';
import { Celebrate, CelebrateCheck } from '@interlace/ui/effects/celebrate';
import { Label } from '@interlace/ui/label';
import { ListenStatus } from '@interlace/ui/patterns/listen-status';
import { SetupChecklist, SetupTask } from '@interlace/ui/patterns/setup-checklist';
import { StepNav, type StepNavStatus } from '@interlace/ui/patterns/step-nav';
import { Switch } from '@interlace/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@interlace/ui/tabs';
import * as React from 'react';
import { expect, userEvent, within } from 'storybook/test';

/**
 * There is no `Onboarding` component: this composes a setup flow out of DS parts, the way
 * packages/ui/docs/onboarding-breakdown.md lays it out. Steps are data, so a later step
 * (connect an agent, add a connector) is one more entry with the same body: a snippet to
 * paste and a ListenStatus that waits for it.
 */
const STEPS = [
  {
    id: 'goal',
    title: 'Pick a goal',
    heading: 'What do you want to do first?',
    lead: 'You can add the rest later.',
  },
  {
    id: 'install',
    title: 'Install',
    heading: 'Add it to your repository',
    lead: 'Paste this, then push.',
  },
  {
    id: 'configure',
    title: 'Configure',
    optional: true,
    heading: 'Tune the defaults',
    lead: 'These are safe to change any time.',
  },
  {
    id: 'done',
    title: 'Done',
    heading: 'You are set up.',
    lead: 'The first findings land on your next pull request.',
  },
] as const;

/** Enter motion for each step body; `key` remounts it so it replays on every step change. */
const STEP_ENTER =
  'flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-4 ' +
  'motion-safe:fill-mode-both motion-safe:duration-(--duration-medium) motion-safe:ease-enter';

/** Celebrate skips its first render, so the Done step fires it once it has mounted. */
function DoneMoment() {
  const [play, setPlay] = React.useState(0);
  React.useEffect(() => setPlay(1), []);
  return (
    <div className="flex items-center gap-4">
      <Celebrate play={play} tone="success">
        <CelebrateCheck size="lg" />
      </Celebrate>
      <div className="flex flex-wrap gap-2">
        <Button>Open the dashboard</Button>
        <Button variant="outline">Invite a teammate</Button>
      </div>
    </div>
  );
}

function Onboarding() {
  const [at, setAt] = React.useState(0);
  const [skipped, setSkipped] = React.useState<string[]>([]);
  const [goal, setGoal] = React.useState<string | null>(null);
  const [heard, setHeard] = React.useState(false);
  const current = STEPS[at]!;
  const step = current.id;

  const status = (index: number, id: string): StepNavStatus =>
    index === at
      ? 'current'
      : skipped.includes(id)
        ? 'skipped'
        : index < at
          ? 'complete'
          : 'upcoming';
  const next = () => setAt((value) => Math.min(value + 1, STEPS.length - 1));
  const skip = () => {
    setSkipped((ids) => [...ids, step]);
    next();
  };

  return (
    <div className="mx-auto grid w-full max-w-content gap-6 md:grid-cols-[1fr_auto]">
      <div className="flex min-w-0 flex-col gap-6">
        <StepNav
          aria-label="Setup"
          steps={STEPS.map((s, index) => ({
            ...s,
            status: status(index, s.id),
          }))}
          onStepChange={(id) => setAt(STEPS.findIndex((s) => s.id === id))}
        />

        <div key={step} className={STEP_ENTER}>
          <header className="flex flex-col gap-1">
            <h2 className="text-2xl font-semibold tracking-tight">{current.heading}</h2>
            <p className="text-muted-foreground">{current.lead}</p>
          </header>
          {step === 'goal' && (
            <ChoiceCardGroup aria-label="Goal" value={goal} onValueChange={setGoal}>
              <ChoiceCard
                value="scan"
                title="Scan pull requests"
                description="Check every change before it merges."
              />
              <ChoiceCard
                value="audit"
                title="Audit the repository"
                description="One full pass over what is there."
              />
              <ChoiceCard
                value="watch"
                title="Watch dependencies"
                description="Hear when a new advisory lands."
              />
            </ChoiceCardGroup>
          )}

          {step === 'install' && (
            <div className="flex flex-col gap-4">
              <Tabs defaultValue="yaml">
                <TabsList>
                  <TabsTrigger value="yaml">Workflow</TabsTrigger>
                  <TabsTrigger value="cli">CLI</TabsTrigger>
                </TabsList>
                <TabsContent value="yaml">
                  <CodeBlock title="workflow.yml" language="yaml">
                    {'- uses: example/action@v1\n  with:\n    mode: pull-request'}
                  </CodeBlock>
                </TabsContent>
                <TabsContent value="cli">
                  <CodeBlock language="bash">{'npx example-cli init'}</CodeBlock>
                </TabsContent>
              </Tabs>
              <ListenStatus status={heard ? 'received' : 'waiting'}>
                {heard ? 'First run received' : 'Waiting for the first run'}
              </ListenStatus>
              {heard ? null : (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  onClick={() => setHeard(true)}
                >
                  Simulate the first run
                </Button>
              )}
            </div>
          )}

          {step === 'configure' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="comments">Comment on pull requests</Label>
                <Switch id="comments" defaultChecked />
              </div>
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="block">Block merges on high findings</Label>
                <Switch id="block" />
              </div>
            </div>
          )}

          {step === 'done' && <DoneMoment />}
        </div>

        {step === 'done' ? null : (
          <div
            data-slot="onboarding-footer"
            className="flex flex-wrap items-center gap-2 border-t pt-4"
          >
            {at > 0 ? (
              <Button variant="ghost" onClick={() => setAt(at - 1)}>
                Back
              </Button>
            ) : null}
            <span className="flex-1" />
            {step === 'configure' ? (
              <Button variant="ghost" onClick={skip}>
                Skip
              </Button>
            ) : null}
            <Button
              onClick={next}
              disabled={(step === 'goal' && !goal) || (step === 'install' && !heard)}
            >
              Continue
            </Button>
          </div>
        )}
      </div>

      <SetupChecklist title="Get started" className="md:w-80">
        <SetupTask title="Pick a goal" done={at > 0} />
        <SetupTask title="Install" done={heard} />
        <SetupTask title="Configure" done={at > 2} />
        <SetupTask
          title="Connect your agent"
          description="Later: point your agent at the MCP server."
        />
      </SetupChecklist>
    </div>
  );
}

const meta = {
  title: 'Pages/Onboarding',
  component: Onboarding,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A setup flow composed from Interlace parts: StepNav, ChoiceCardGroup, Tabs + CodeBlock, ' +
          'ListenStatus, Switch rows, a Button footer, Celebrate and SetupChecklist.',
      },
    },
  },
} satisfies Meta<typeof Onboarding>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Click through it yourself: each step slides in, the status pings while it waits, the Done step bursts. */
export const Interactive: Story = {};

/** The same flow driven by a play function: the regression test, so it ends on Done. */
export const Flow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const continueButton = canvas.getByRole('button', { name: 'Continue' });
    await expect(continueButton).toBeDisabled();
    await userEvent.click(canvas.getByRole('radio', { name: /Scan pull requests/ }));
    await userEvent.click(continueButton);
    await expect(canvas.getByRole('status')).toHaveTextContent('Waiting for the first run');
    await userEvent.click(canvas.getByRole('button', { name: 'Simulate the first run' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('First run received');
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Skip' }));
    await expect(canvas.getByRole('heading', { name: 'You are set up.' })).toBeInTheDocument();
  },
};
