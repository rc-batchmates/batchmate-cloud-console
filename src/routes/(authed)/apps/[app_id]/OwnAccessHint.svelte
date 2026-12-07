<script lang="ts">
  import InfoIcon from "@lucide/svelte/icons/info";
  import type { AccessGrant, AppListItem, Resource } from "#lib/api.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Popover from "#lib/components/ui/popover/index.js";
  import { accessTypeLabel, missingOwnAccess } from "./access-rules.js";

  let {
    app,
    resource,
    grants,
    onlink,
  }: {
    app: AppListItem;
    resource: Resource;
    grants: AccessGrant[];
    /** Opens the link dialog for this project and `resource`. */
    onlink: (resourceId: string) => void;
  } = $props();

  let missing = $derived(missingOwnAccess(app, resource, grants));
  let open = $state(false);

  function link() {
    open = false;
    onlink(resource.resource_id);
  }
</script>

{#if missing.length > 0}
  <Popover.Root bind:open>
    <Popover.Trigger>
      {#snippet child({ props })}
        <button
          {...props}
          type="button"
          class="inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="About this project's apps and {resource.name}"
        >
          <InfoIcon class="size-3.5" />
          Not linked to this project
        </button>
      {/snippet}
    </Popover.Trigger>
    <Popover.Content align="start" class="grid w-80 gap-3 text-sm">
      <Popover.Header>
        <Popover.Description>
          This project's apps cannot use {resource.name}.
        </Popover.Description>
      </Popover.Header>
      <Button size="sm" variant="outline" onclick={link}>
        Link this project
      </Button>
    </Popover.Content>
  </Popover.Root>
{/if}
