<script lang="ts">
  import OptionRadioGroup from "./OptionRadioGroup.svelte";
  import {
    ACCESS_MODES,
    APPROVAL_OPTIONS,
    GRANT_AUDIENCES,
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
  <span id="{idPrefix}-access-label" class="text-sm font-medium"> Who can use this API? </span>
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
