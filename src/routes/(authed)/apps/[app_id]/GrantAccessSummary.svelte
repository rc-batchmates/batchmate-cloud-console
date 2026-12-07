<script lang="ts">
  import type { AccessGrant } from "#lib/api.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { GRANT_AUDIENCES, accessTypeLabel, audienceFor } from "./access-rules.js";

  /** The grants one project holds on one API, sorted by access type. */
  let { grants }: { grants: AccessGrant[] } = $props();

  let label = $derived(
    GRANT_AUDIENCES.find((a) => a.value === audienceFor(grants.map((g) => g.access_type)))?.label,
  );
  let autonomous = $derived(grants.find((g) => g.access_type === "autonomous"));
</script>

{#snippet grantBadge(grant: AccessGrant)}
  <Badge variant="secondary" title={`Added ${new Date(grant.created_at).toLocaleString()}`}>
    {accessTypeLabel(grant.access_type)}
  </Badge>
{/snippet}

<div class="flex flex-wrap items-center gap-1">
  {#if label}
    <span class="mr-1">{label}</span>
    {#if autonomous}
      {@render grantBadge(autonomous)}
    {/if}
  {:else}
    {#each grants as grant (grant.grant_id)}
      {@render grantBadge(grant)}
    {/each}
  {/if}
</div>
