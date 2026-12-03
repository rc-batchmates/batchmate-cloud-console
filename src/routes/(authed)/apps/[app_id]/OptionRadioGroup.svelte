<script lang="ts" generics="T extends string">
  import type { Snippet } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import { slide } from "svelte/transition";
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import { Label } from "#lib/components/ui/label/index.js";
  import * as RadioGroup from "#lib/components/ui/radio-group/index.js";
  import { OPTION_CARD_CLASS, OPTION_LABEL_CLASS } from "./access-rules.js";

  /**
   * Radio cards. `idPrefix` keeps ids unique across the dialogs on a page. Options that pass
   * `hasPanel` expand to show `panel` while selected.
   */
  let {
    options,
    value,
    onpick,
    idPrefix,
    labelledby,
    disabled = false,
    panel,
    hasPanel = () => false,
  }: {
    options: readonly { value: T; label: string; description: string }[];
    value: T | "";
    onpick: (value: T) => void;
    idPrefix: string;
    labelledby: string;
    disabled?: boolean;
    panel?: Snippet<[T]>;
    hasPanel?: (value: T) => boolean;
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
    {@const selected = value === o.value}
    {@const expandable = panel !== undefined && hasPanel(o.value)}
    <div
      data-option
      class={[
        OPTION_CARD_CLASS,
        selected && "border-primary",
        // Keep the panel's own cards readable: only tint cards that don't hold others.
        selected && !expandable && "bg-accent/50",
        selected && expandable && "bg-accent/20",
      ]}
    >
      <Label for={`${idPrefix}-${o.value}`} class={OPTION_LABEL_CLASS}>
        <RadioGroup.Item value={o.value} id={`${idPrefix}-${o.value}`} class="mt-0.5" />
        <span class="grid flex-1 gap-0.5">
          <span class="font-medium">{o.label}</span>
          <span class="font-normal text-muted-foreground">{o.description}</span>
        </span>
        {#if expandable}
          <ChevronDownIcon
            aria-hidden="true"
            class={[
              "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
              selected && "rotate-180",
            ]}
          />
        {/if}
      </Label>
      {#if selected && expandable}
        <!-- Outside the label, so clicking in the panel doesn't click the option. -->
        <div transition:slide={{ duration: prefersReducedMotion.current ? 0 : 200 }}>
          <div class="mx-3 grid gap-4 border-t py-3">
            {@render panel?.(o.value)}
          </div>
        </div>
      {/if}
    </div>
  {/each}
</RadioGroup.Root>
