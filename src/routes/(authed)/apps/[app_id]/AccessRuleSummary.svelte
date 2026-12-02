<script lang="ts">
  import type { Resource, ResourcePolicy } from "#lib/api.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { accessTypeLabel, approvalLabel, sortedPolicies, summarize } from "./access-rules.js";

  let { resource }: { resource: Resource } = $props();

  let policies = $derived(sortedPolicies(resource));
  let summary = $derived(summarize(resource));
  let autonomous = $derived(policies.find((p) => p.access_type === "autonomous"));
</script>

{#snippet pill(policy: ResourcePolicy)}
  <Badge
    variant={policy.approval === "auto_approve" ? "secondary" : "outline"}
    title={`Updated ${new Date(policy.updated_at).toLocaleString()}`}
    >{accessTypeLabel(policy.access_type)} · {approvalLabel(policy.approval)}</Badge
  >
{/snippet}

{#if policies.length === 0}
  <span class="text-muted-foreground">Only projects you grant access to</span>
{:else if summary}
  <div class="flex flex-wrap items-center gap-1">
    <span class="mr-1">{summary}</span>
    {#if autonomous}
      {@render pill(autonomous)}
    {/if}
  </div>
{:else}
  <div class="flex flex-wrap items-center gap-1">
    {#each policies as policy (policy.policy_id)}
      {@render pill(policy)}
    {/each}
  </div>
{/if}
