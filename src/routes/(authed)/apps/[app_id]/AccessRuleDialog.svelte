<script lang="ts">
  import { invalidate } from "$app/navigation";
  import {
    ACCESS_TYPES,
    APPROVAL_POLICIES,
    createResourcePolicy,
    deleteResourcePolicy,
    updateResourcePolicy,
    type ApprovalPolicy,
    type Resource,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import * as RadioGroup from "#lib/components/ui/radio-group/index.js";
  import * as Select from "#lib/components/ui/select/index.js";
  import * as Tabs from "#lib/components/ui/tabs/index.js";
  import {
    AUDIENCES,
    CHOICES,
    OPTION_CLASS,
    PRESET_TYPES,
    choiceLabel,
    choicesFor,
    emptyChoices,
    presetFor,
    type Audience,
    type Choices,
    type RuleChoice,
  } from "./access-rules.js";

  let open = $state(false);
  let resource = $state<Resource | null>(null);
  let choices = $state<Choices>(emptyChoices());
  // The approval to use when switching from "Nobody" to an audience.
  let lastApproval = $state<ApprovalPolicy>("require_approval");
  // Whether the presets or the per-type custom rules are shown.
  let mode = $state<"presets" | "custom">("presets");
  const save = action();

  let existing = $derived(resource?.access_policies ?? []);
  let preset = $derived(presetFor(choices));

  let creates = $derived(
    ACCESS_TYPES.flatMap(({ value: access_type }) => {
      const approval = choices[access_type];
      return approval !== "none" && !existing.some((p) => p.access_type === access_type)
        ? [{ access_type, approval }]
        : [];
    }),
  );
  let updates = $derived(
    existing.flatMap((policy) => {
      const approval = choices[policy.access_type];
      return approval !== "none" && approval !== policy.approval ? [{ policy, approval }] : [];
    }),
  );
  let deletes = $derived(existing.filter((p) => choices[p.access_type] === "none"));
  let changed = $derived(creates.length + updates.length + deletes.length > 0);

  /** Opens the dialog on one API's rules. */
  export function edit(target: Resource) {
    resource = target;
    choices = choicesFor(target);
    const loaded = presetFor(choices);
    lastApproval = loaded?.approval ?? "require_approval";
    mode = loaded === null ? "custom" : "presets";
    save.clear();
    open = true;
  }

  function pickAudience(audience: Audience) {
    const types = AUDIENCES.find((a) => a.value === audience)?.types ?? [];
    const approval = preset?.approval ?? lastApproval;
    for (const t of PRESET_TYPES) {
      choices[t] = types.includes(t) ? approval : "none";
    }
  }

  function pickApproval(approval: ApprovalPolicy) {
    lastApproval = approval;
    // Apply to every offered signed-in access type, whether or not they match a preset.
    for (const t of PRESET_TYPES) {
      if (choices[t] !== "none") {
        choices[t] = approval;
      }
    }
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!resource) {
      return;
    }
    const resId = resource.resource_id;
    const toCreate = creates;
    const toUpdate = updates;
    const toDelete = deletes;
    const saved = await save.run(async () => {
      try {
        await Promise.all([
          ...toCreate.map(({ access_type, approval }) =>
            createResourcePolicy({ resource_id: resId, access_type, approval }),
          ),
          ...toUpdate.map(({ policy, approval }) =>
            updateResourcePolicy(policy.policy_id, { approval }),
          ),
          ...toDelete.map((policy) => deleteResourcePolicy(policy.policy_id)),
        ]);
      } finally {
        // Some changes may have landed even if another failed; show the real state.
        await invalidate("app:apps");
      }
      return true;
    });
    if (saved) {
      open = false;
    }
  }

  let nobody = $derived(preset?.audience === "nobody");
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto">
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>Who can use {resource?.name}?</Dialog.Title>
        <Dialog.Description>Choose which projects can ask to use this API.</Dialog.Description>
      </Dialog.Header>
      <Tabs.Root bind:value={mode}>
        <Tabs.List class="w-full">
          <Tabs.Trigger value="presets">Presets</Tabs.Trigger>
          <Tabs.Trigger value="custom">Custom rules</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="presets" class="grid gap-4 pt-2">
          {#if preset === null}
            <p class="text-sm text-muted-foreground">
              The current rules don't match a preset. Choose an option to replace them.
            </p>
          {/if}
          <div class="grid gap-2">
            <span id="rule-audience-label" class="text-sm font-medium">Who can request access?</span
            >
            <RadioGroup.Root
              value={preset?.audience ?? ""}
              onValueChange={(value) => pickAudience(value as Audience)}
              aria-labelledby="rule-audience-label"
              class="gap-2"
            >
              {#each AUDIENCES as a (a.value)}
                <Label for={`rule-audience-${a.value}`} class={OPTION_CLASS}>
                  <RadioGroup.Item value={a.value} id={`rule-audience-${a.value}`} class="mt-0.5" />
                  <span class="grid gap-0.5">
                    <span class="font-medium">{a.label}</span>
                    <span class="font-normal text-muted-foreground">{a.description}</span>
                  </span>
                </Label>
              {/each}
            </RadioGroup.Root>
          </div>
          <div class="grid gap-2">
            <span
              id="rule-approval-label"
              class={["text-sm font-medium", nobody && "text-muted-foreground"]}
              >How are requests handled?</span
            >
            <RadioGroup.Root
              value={preset?.approval ?? (nobody ? lastApproval : "")}
              onValueChange={(value) => pickApproval(value as ApprovalPolicy)}
              disabled={nobody}
              aria-labelledby="rule-approval-label"
              class="gap-2"
            >
              {#each APPROVAL_POLICIES as p (p.value)}
                <Label for={`rule-approval-${p.value}`} class={OPTION_CLASS}>
                  <RadioGroup.Item value={p.value} id={`rule-approval-${p.value}`} class="mt-0.5" />
                  <span class="grid gap-0.5">
                    <span class="font-medium">{p.option}</span>
                    <span class="font-normal text-muted-foreground">{p.description}</span>
                  </span>
                </Label>
              {/each}
            </RadioGroup.Root>
          </div>
        </Tabs.Content>
        <Tabs.Content value="custom" class="grid gap-3 pt-2">
          {#each ACCESS_TYPES as t (t.value)}
            <div class="grid grid-cols-[1fr_11rem] items-center gap-3">
              <div class="grid gap-0.5">
                <Label for={`rule-type-${t.value}`}>{t.label}</Label>
                <span class="text-xs text-muted-foreground">{t.description}</span>
              </div>
              <Select.Root
                type="single"
                value={choices[t.value]}
                onValueChange={(value) => (choices[t.value] = value as RuleChoice)}
              >
                <Select.Trigger id={`rule-type-${t.value}`} class="w-full">
                  {choiceLabel(choices[t.value])}
                </Select.Trigger>
                <Select.Content>
                  {#each CHOICES as c (c.value)}
                    <Select.Item value={c.value} label={c.label} />
                  {/each}
                </Select.Content>
              </Select.Root>
            </div>
          {/each}
        </Tabs.Content>
      </Tabs.Root>
      <ErrorAlert error={save.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button type="submit" disabled={save.pending || !changed}>Save</Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
