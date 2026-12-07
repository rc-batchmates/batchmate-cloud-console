<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { slide } from "svelte/transition";
  import { Checkbox } from "#lib/components/ui/checkbox/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import OptionRadioGroup from "./OptionRadioGroup.svelte";
  import {
    ACCESS_MODES,
    APPROVAL_OPTIONS,
    GRANT_AUDIENCES,
    OPTION_CARD_CLASS,
    OPTION_LABEL_CLASS,
    type AccessMode,
    type PresetAnswers,
  } from "./access-rules.js";

  /** The "Who can use this API?" questions. `idPrefix` keeps ids unique on the page. */
  let {
    value,
    onchange,
    idPrefix,
    disabled = false,
  }: {
    value: PresetAnswers;
    onchange: (value: PresetAnswers) => void;
    idPrefix: string;
    disabled?: boolean;
  } = $props();

  // All projects already includes this project, so the link would add nothing.
  let allProjects = $derived(value.access === "all");
  let selfChecked = $derived(value.self && !allProjects);
</script>

<!-- Ids include the mode because two panels exist briefly while one closes and another opens. -->
{#snippet panel(mode: AccessMode)}
  <div class="grid gap-2">
    <span id="{idPrefix}-{mode}-audience-label" class="text-sm font-medium">
      What kinds of apps?
    </span>
    <OptionRadioGroup
      options={GRANT_AUDIENCES}
      value={value.audience}
      onpick={(audience) => onchange({ ...value, audience })}
      {disabled}
      idPrefix="{idPrefix}-{mode}-audience"
      labelledby="{idPrefix}-{mode}-audience-label"
    />
  </div>
  {#if mode === "request"}
    <div class="grid gap-2">
      <span id="{idPrefix}-{mode}-approval-label" class="text-sm font-medium">
        How are requests handled?
      </span>
      <OptionRadioGroup
        options={APPROVAL_OPTIONS}
        value={value.approval}
        onpick={(approval) => onchange({ ...value, approval })}
        {disabled}
        idPrefix="{idPrefix}-{mode}-approval"
        labelledby="{idPrefix}-{mode}-approval-label"
      />
    </div>
  {/if}
{/snippet}

<div class="grid gap-2">
  <span id="{idPrefix}-access-label" class="text-sm font-medium">
    Who can use this API?
  </span>
  <OptionRadioGroup
    options={ACCESS_MODES}
    value={value.access}
    onpick={(access) => onchange({ ...value, access })}
    {disabled}
    idPrefix="{idPrefix}-access"
    labelledby="{idPrefix}-access-label"
    hasPanel={(mode) => mode !== "granted"}
    {panel}
  />
</div>

<!-- Linking the API's own project is separate from who else can use it. All projects covers it. -->
<div
  class={[OPTION_CARD_CLASS, selfChecked && "border-primary bg-accent/20"]}
  data-option
>
  <Label for="{idPrefix}-self" class={OPTION_LABEL_CLASS}>
    <Checkbox
      id="{idPrefix}-self"
      checked={selfChecked}
      onCheckedChange={(self) => onchange({ ...value, self })}
      disabled={disabled || allProjects}
      class="mt-0.5"
    />
    <span class="grid flex-1 gap-0.5">
      <span class="font-medium">This project's apps</span>
      <span class="font-normal text-muted-foreground">
        {allProjects
          ? "Already included in all projects."
          : "Links this project to its own API."}
      </span>
    </span>
  </Label>
  {#if selfChecked}
    <div
      transition:slide={{ duration: prefersReducedMotion.current ? 0 : 200 }}
    >
      <div class="mx-3 grid gap-2 border-t py-3">
        <span id="{idPrefix}-self-audience-label" class="text-sm font-medium">
          What kinds of apps?
        </span>
        <OptionRadioGroup
          options={GRANT_AUDIENCES}
          value={value.selfAudience}
          onpick={(selfAudience) => onchange({ ...value, selfAudience })}
          {disabled}
          idPrefix="{idPrefix}-self-audience"
          labelledby="{idPrefix}-self-audience-label"
        />
      </div>
    </div>
  {/if}
</div>
