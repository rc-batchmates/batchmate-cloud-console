<script lang="ts">
  import OptionRadioGroup from "./OptionRadioGroup.svelte";
  import {
    ACCESS_MODES,
    APPROVAL_OPTIONS,
    GRANT_AUDIENCES,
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

<div class="grid gap-2">
  <span id="{idPrefix}-access-label" class="text-sm font-medium"> Who can use this API? </span>
  <OptionRadioGroup
    options={ACCESS_MODES}
    value={value.access}
    onpick={(access) => onchange({ ...value, access })}
    {disabled}
    idPrefix="{idPrefix}-access"
    labelledby="{idPrefix}-access-label"
  />
</div>
{#if value.access === "request" || value.access === "all"}
  <div class="grid gap-2">
    <span id="{idPrefix}-audience-label" class="text-sm font-medium"> What kinds of apps? </span>
    <OptionRadioGroup
      options={GRANT_AUDIENCES}
      value={value.audience}
      onpick={(audience) => onchange({ ...value, audience })}
      {disabled}
      idPrefix="{idPrefix}-audience"
      labelledby="{idPrefix}-audience-label"
    />
  </div>
{/if}
{#if value.access === "request"}
  <div class="grid gap-2">
    <span id="{idPrefix}-approval-label" class="text-sm font-medium">
      How are requests handled?
    </span>
    <OptionRadioGroup
      options={APPROVAL_OPTIONS}
      value={value.approval}
      onpick={(approval) => onchange({ ...value, approval })}
      {disabled}
      idPrefix="{idPrefix}-approval"
      labelledby="{idPrefix}-approval-label"
    />
  </div>
{/if}
