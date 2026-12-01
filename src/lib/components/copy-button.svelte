<script lang="ts">
  import CheckIcon from "@lucide/svelte/icons/check";
  import CopyIcon from "@lucide/svelte/icons/copy";
  import { Button, type ButtonSize, type ButtonVariant } from "#lib/components/ui/button/index.js";

  let {
    value,
    label = "Copy",
    variant = "ghost",
    size = "icon-xs",
    class: className,
  }: {
    value: string;
    /** Accessible name, e.g. "Copy client ID". */
    label?: string;
    variant?: ButtonVariant;
    size?: ButtonSize;
    class?: string;
  } = $props();

  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    await navigator.clipboard.writeText(value);
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 1500);
  }

  $effect(() => () => clearTimeout(timer));
</script>

<span class="relative inline-flex">
  <Button {variant} {size} class={className} aria-label={label} title={label} onclick={copy}>
    {#if copied}<CheckIcon class="text-success" />{:else}<CopyIcon />{/if}
  </Button>
  <span
    role="status"
    class={[
      "pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-sm bg-foreground px-1.5 py-0.5 font-sans text-xs whitespace-nowrap text-background transition-opacity",
      copied ? "opacity-100" : "opacity-0",
    ]}
  >
    {copied ? "Copied" : ""}
  </span>
</span>
