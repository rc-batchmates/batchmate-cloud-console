<script lang="ts">
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import type { AppListItem } from "#lib/api.js";
  import { plural } from "#lib/utils.js";

  let { apps, limit = 3 }: { apps: AppListItem[]; limit?: number } = $props();

  let recent = $derived(
    apps
      .toSorted((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, limit),
  );
</script>

<section aria-labelledby="recent-heading" class="space-y-2">
  <h2 id="recent-heading" class="text-sm font-medium text-muted-foreground">
    Your recent projects
  </h2>
  <ul class="divide-y overflow-hidden rounded-lg border bg-card">
    {#each recent as app (app.app_id)}
      <li>
        <a
          href="/apps/{app.app_id}"
          class="flex items-center gap-3 px-4 py-3 text-sm outline-none hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          <span class="min-w-0 flex-1 truncate">
            <span class="font-medium">{app.name}</span>
            <span class="text-muted-foreground">
              (<code class="font-mono">{app.slug}</code>)
            </span>
          </span>
          <span class="hidden text-xs text-muted-foreground sm:inline">
            {plural(app.clients.length, "app")} · {plural(
              app.resources.length,
              "API",
            )}
          </span>
          <ChevronRightIcon
            class="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </a>
      </li>
    {/each}
  </ul>
</section>
