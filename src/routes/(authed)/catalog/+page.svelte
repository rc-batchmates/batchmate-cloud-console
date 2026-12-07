<script lang="ts">
  import { describeOwner, isOwnedBy } from "#lib/api.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  function count(n: number, singular: string, plural: string): string {
    return `${n} ${n === 1 ? singular : plural}`;
  }

  let query = $state("");
  let apps = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return data.apps;
    }
    return data.apps.filter((app) => app.name.toLowerCase().includes(q) || app.slug.includes(q));
  });
</script>

<svelte:head>
  <title>Project Catalog · Console</title>
</svelte:head>

<div class="flex flex-wrap items-center justify-between gap-4">
  <div>
    <h1 class="text-2xl font-semibold">Project Catalog</h1>
    <p class="text-sm text-muted-foreground">Browse projects and the APIs they provide.</p>
  </div>
  <Input class="w-full sm:w-64" type="search" placeholder="Search projects" bind:value={query} />
</div>

{#if data.apps.length === 0}
  <p class="text-sm text-muted-foreground">No projects have been created yet.</p>
{:else if apps.length === 0}
  <p class="text-sm text-muted-foreground">No projects match "{query}".</p>
{:else}
  <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {#each apps as app (app.app_id)}
      <Card.Root class="relative transition-colors hover:bg-accent/50">
        <Card.Header>
          <Card.Title>
            <a href="/catalog/apps/{app.slug}" class="after:absolute after:inset-0">
              {app.name}
            </a>
          </Card.Title>
          <Card.Description><code>{app.slug}</code></Card.Description>
          {#if isOwnedBy(app, data.session.user_id)}
            <Card.Action><Badge variant="secondary">Yours</Badge></Card.Action>
          {/if}
        </Card.Header>
        <Card.Content class="flex-1 text-sm text-muted-foreground">
          {count(app.clients.length, "app", "apps")} · {count(app.resources.length, "API", "APIs")}
        </Card.Content>
        <Card.Footer class="text-xs text-muted-foreground">
          <span class="truncate">
            {app.owners.map(describeOwner).join(", ") || "No owners"}
          </span>
        </Card.Footer>
      </Card.Root>
    {/each}
  </div>
{/if}
