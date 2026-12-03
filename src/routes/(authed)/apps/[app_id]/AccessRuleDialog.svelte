<script lang="ts">
  import { invalidate } from "$app/navigation";
  import {
    ACCESS_TYPES,
    createAccessGrant,
    createResourcePolicy,
    deleteAccessGrant,
    deleteResourcePolicy,
    updateResourcePolicy,
    type AccessGrant,
    type AccessType,
    type Resource,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import * as Select from "#lib/components/ui/select/index.js";
  import * as Tabs from "#lib/components/ui/tabs/index.js";
  import AccessPresetFields from "./AccessPresetFields.svelte";
  import {
    AUDIENCES,
    CHOICES,
    PRESET_TYPES,
    choiceLabel,
    choicesFor,
    defaultAnswers,
    emptyChoices,
    presetFor,
    type Choices,
    type PresetAnswers,
    type RuleChoice,
  } from "./access-rules.js";

  let { resources, grants }: { resources: Resource[]; grants: AccessGrant[] } = $props();

  let open = $state(false);
  let resourceId = $state<string | null>(null);
  let choices = $state<Choices>(emptyChoices());
  // Answers to keep while a preset that doesn't use them is selected.
  let answers = $state<PresetAnswers>(defaultAnswers());
  // Whether the presets or the per-type custom rules are shown.
  let mode = $state<"presets" | "custom">("presets");
  const save = action();

  // Read live, so retrying after a partial failure only sends what's left.
  let resource = $derived(resources.find((r) => r.resource_id === resourceId));
  let current = $derived(choicesFor(resource, grants));
  let preset = $derived(presetFor(choices));
  let presetAnswers = $derived<PresetAnswers>({
    access: preset?.access ?? "",
    audience: preset?.audience ?? answers.audience,
    approval: preset?.approval ?? answers.approval,
  });

  let changedTypes = $derived(
    ACCESS_TYPES.map((t) => t.value).filter((t) => choices[t] !== current[t]),
  );
  let closing = $derived(changedTypes.some((t) => current[t] === "all"));

  /** Opens the dialog on one API's rules. */
  export function edit(target: Resource) {
    resourceId = target.resource_id;
    choices = choicesFor(target, grants);
    const loaded = presetFor(choices);
    const defaults = defaultAnswers();
    answers = {
      access: loaded?.access ?? "",
      audience: loaded?.audience ?? defaults.audience,
      approval: loaded?.approval ?? defaults.approval,
    };
    mode = loaded === null ? "custom" : "presets";
    save.clear();
    open = true;
  }

  function pickAnswers(next: PresetAnswers) {
    answers = next;
    const types = AUDIENCES.find((a) => a.value === next.audience)?.types ?? [];
    const choice: RuleChoice =
      next.access === "all" ? "all" : next.access === "request" ? next.approval : "none";
    // Presets leave autonomous access as it is.
    for (const t of PRESET_TYPES) {
      choices[t] = types.includes(t) ? choice : "none";
    }
  }

  /** Applies the choice for one access type, adding access before removing any. */
  async function applyChoice(target: Resource, access_type: AccessType, choice: RuleChoice) {
    const resource_id = target.resource_id;
    const policy = target.access_policies.find((p) => p.access_type === access_type);
    const grant = grants.find(
      (g) => g.any_app && g.resource.resource_id === resource_id && g.access_type === access_type,
    );
    if (choice === "all") {
      if (!grant) {
        await createAccessGrant({ any_app: true, resource_id, access_type });
      }
    } else if (choice !== "none") {
      if (!policy) {
        await createResourcePolicy({
          resource_id,
          access_type,
          approval: choice,
        });
      } else if (policy.approval !== choice) {
        await updateResourcePolicy(policy.policy_id, { approval: choice });
      }
    }
    if (policy && (choice === "all" || choice === "none")) {
      await deleteResourcePolicy(policy.policy_id);
    }
    if (grant && choice !== "all") {
      await deleteAccessGrant(grant.grant_id);
    }
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!resource) {
      return;
    }
    const target = resource;
    const changes = changedTypes.map((type) => ({
      type,
      choice: choices[type],
    }));
    const saved = await save.run(async () => {
      // Let every change finish, so the refresh below shows the real state.
      const results = await Promise.allSettled(
        changes.map(({ type, choice }) => applyChoice(target, type, choice)),
      );
      await invalidate("app:apps");
      const failure = results.find((r) => r.status === "rejected");
      if (failure) {
        throw failure.reason;
      }
      return true;
    });
    if (saved) {
      open = false;
    }
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="max-h-[90vh] overflow-y-auto">
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>Access policy for {resource?.name}</Dialog.Title>
        <Dialog.Description>Choose which projects can use this API.</Dialog.Description>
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
          <AccessPresetFields
            value={presetAnswers}
            onchange={pickAnswers}
            disabled={save.pending}
            idPrefix="rule"
          />
        </Tabs.Content>
        <Tabs.Content value="custom" class="grid gap-3 pt-2">
          {#each ACCESS_TYPES as t (t.value)}
            <div class="grid grid-cols-[1fr_11rem] items-center gap-3">
              <div class="grid gap-0.5">
                <Label for={`rule-type-${t.value}`}>{t.label}</Label>
                <span class="text-xs text-muted-foreground">
                  {t.description}
                </span>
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
      {#if closing}
        <p class="text-sm text-muted-foreground">
          Some access will no longer be granted to all projects. Those that haven't been granted
          specific access will lose it.
        </p>
      {/if}
      <ErrorAlert error={save.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button type="submit" disabled={save.pending || changedTypes.length === 0}>Save</Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
