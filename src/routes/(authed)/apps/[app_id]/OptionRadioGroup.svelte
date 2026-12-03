<script lang="ts" generics="T extends string">
  import { Label } from "#lib/components/ui/label/index.js";
  import * as RadioGroup from "#lib/components/ui/radio-group/index.js";
  import { OPTION_CLASS } from "./access-rules.js";

  /** Radio cards. `idPrefix` keeps ids unique across the dialogs on a page. */
  let {
    options,
    value,
    onpick,
    idPrefix,
    labelledby,
    disabled = false,
  }: {
    options: readonly { value: T; label: string; description: string }[];
    value: T | "";
    onpick: (value: T) => void;
    idPrefix: string;
    labelledby: string;
    disabled?: boolean;
  } = $props();
</script>

<RadioGroup.Root
  {value}
  onValueChange={(picked) => onpick(picked as T)}
  {disabled}
  aria-labelledby={labelledby}
  class="gap-2"
>
  {#each options as o (o.value)}
    <Label for={`${idPrefix}-${o.value}`} class={OPTION_CLASS}>
      <RadioGroup.Item value={o.value} id={`${idPrefix}-${o.value}`} class="mt-0.5" />
      <span class="grid gap-0.5">
        <span class="font-medium">{o.label}</span>
        <span class="font-normal text-muted-foreground">{o.description}</span>
      </span>
    </Label>
  {/each}
</RadioGroup.Root>
