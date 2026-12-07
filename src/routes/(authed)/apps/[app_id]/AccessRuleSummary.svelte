<script lang="ts">
  import type { AccessGrant, Resource, ResourcePolicy } from "#lib/api.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import {
    AUDIENCES,
    accessTypeLabel,
    selfAudienceFor,
    selfGrantsFor,
    approvalLabel,
    openTypesFor,
    sortedPolicies,
    summarize,
    summarizeOpen,
  } from "./access-rules.js";

  let { resource, grants }: { resource: Resource; grants: AccessGrant[] } = $props();

  let policies = $derived(sortedPolicies(resource));
  let summary = $derived(summarize(resource));
  let openTypes = $derived(openTypesFor(resource, grants));
  let openSummary = $derived(summarizeOpen(openTypes));
  // Rules that still matter: the access types not already open to all projects.
  let remaining = $derived(policies.filter((p) => !openTypes.includes(p.access_type)));
  let autonomous = $derived(policies.find((p) => p.access_type === "autonomous"));
  // What this project is linked to its own API for: an audience, or the types when none matches.
  let selfLabel = $derived.by(() => {
    const types = selfGrantsFor(resource, grants).map((g) => g.access_type);
    if (types.length === 0) {
      return undefined;
    }
    const audience = selfAudienceFor(types);
    return audience
      ? AUDIENCES.find((a) => a.value === audience)?.label
      : types.map(accessTypeLabel).join(", ");
  });
</script>

{#snippet pill(policy: ResourcePolicy)}
  <Badge
    variant={policy.approval === "auto_approve" ? "secondary" : "outline"}
    title={`Updated ${new Date(policy.updated_at).toLocaleString()}`}
  >
    {accessTypeLabel(policy.access_type)} · {approvalLabel(policy.approval)}
  </Badge>
{/snippet}

{#if openSummary}
  <div class="flex flex-wrap items-center gap-1">
    <span class="mr-1">{openSummary}</span>
    {#if openTypes.includes("autonomous")}
      <Badge variant="secondary">
        {accessTypeLabel("autonomous")} · All projects
      </Badge>
    {/if}
    {#each remaining as policy (policy.policy_id)}
      {@render pill(policy)}
    {/each}
  </div>
{:else if policies.length === 0}
  <span class="text-muted-foreground">Only projects you link</span>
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
<!-- Access open to all projects already includes this project. -->
{#if selfLabel && !openSummary}
  <div class="mt-1">
    <Badge variant="outline">This project · {selfLabel}</Badge>
  </div>
{/if}
