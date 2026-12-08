<script lang="ts">
  import type { AccessGrant, Resource } from "#lib/api.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import {
    accessTypeLabel,
    accessTypeOrder,
    openTypesFor,
    summarizeOpen,
  } from "./access-rules.js";

  let { resource, grants }: { resource: Resource; grants: AccessGrant[] } = $props();

  let openTypes = $derived(
    openTypesFor(resource, grants).sort((a, b) => accessTypeOrder(a) - accessTypeOrder(b)),
  );
  let openSummary = $derived(summarizeOpen(openTypes));
</script>

<div class="flex flex-wrap items-center gap-1">
  {#if openSummary}
    <span class="mr-1">{openSummary}</span>
    {#if openTypes.includes("autonomous")}
      <Badge variant="secondary">
        {accessTypeLabel("autonomous")}
      </Badge>
    {/if}
  {:else if openTypes.length > 0}
    {#each openTypes as type (type)}
      <Badge variant="secondary">{accessTypeLabel(type)}</Badge>
    {/each}
  {:else}
    <span class="mr-1 text-muted-foreground">Only projects you link</span>
  {/if}
</div>
