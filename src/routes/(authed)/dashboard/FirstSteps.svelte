<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import CheckIcon from "@lucide/svelte/icons/check";
  import type { AppListItem } from "#lib/api.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import { firstSteps } from "./first-steps.js";

  let { apps }: { apps: AppListItem[] } = $props();

  let steps = $derived(firstSteps(apps));
  let doneCount = $derived(steps.filter((s) => s.done).length);
  let nextStep = $derived(steps.find((s) => !s.done));
</script>

<Card.Root>
  <Card.Header>
    <Card.Title class="text-base">First steps</Card.Title>
    <Card.Description>
      {apps.length === 0
        ? "Get a project live in a few steps."
        : "Finish setting up so people can sign in to what you've built."}
    </Card.Description>
    <Card.Action>
      <span class="text-sm text-muted-foreground tabular-nums"
        >{doneCount} of {steps.length} done</span
      >
    </Card.Action>
    <div
      class="col-span-full mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-label="Setup progress"
      aria-valuemin={0}
      aria-valuemax={steps.length}
      aria-valuenow={doneCount}
    >
      <div
        class="h-full rounded-full bg-primary transition-[width]"
        style:width="{(doneCount / steps.length) * 100}%"
      ></div>
    </div>
  </Card.Header>
  <Card.Content>
    <ol class="divide-y">
      {#each steps as step, i (step.title)}
        {@const current = step === nextStep}
        <li class="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
          <div class="flex flex-1 items-start gap-3">
            {#if step.done}
              <span
                class="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-success/15 text-success"
              >
                <CheckIcon class="size-3.5" strokeWidth={3} />
              </span>
            {:else}
              <span
                class={[
                  "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular-nums",
                  current ? "border-primary text-primary" : "text-muted-foreground",
                ]}
              >
                {i + 1}
              </span>
            {/if}
            <div class="min-w-0">
              <p
                class={[
                  "flex flex-wrap items-center gap-2 font-medium",
                  step.done && "text-muted-foreground line-through decoration-muted-foreground/50",
                ]}
              >
                {step.title}
                {#if step.done}
                  <span class="sr-only">(done)</span>
                {:else if step.optional}
                  <Badge variant="secondary">Optional</Badge>
                {/if}
              </p>
              {#if !step.done}
                <p class="text-sm text-muted-foreground">{step.description}</p>
              {/if}
            </div>
          </div>
          {#if !step.done}
            {@const blocked = i > 0 && apps.length === 0}
            <Button
              href={blocked ? undefined : step.href}
              disabled={blocked}
              title={blocked ? "Create a project first" : undefined}
              variant={current ? "default" : "outline"}
              size="sm"
              class="ml-9 self-start sm:ml-0 sm:self-center"
            >
              {step.action}<ArrowRightIcon data-icon="inline-end" />
            </Button>
          {/if}
        </li>
      {/each}
    </ol>
  </Card.Content>
</Card.Root>
