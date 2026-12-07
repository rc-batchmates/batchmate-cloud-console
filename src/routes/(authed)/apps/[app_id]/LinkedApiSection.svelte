<script lang="ts">
  import { invalidate } from "$app/navigation";
  import UnlinkIcon from "@lucide/svelte/icons/unlink";
  import {
    deleteAccessGrant,
    type AccessGrant,
    type App,
    type AppListItem,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ConfirmDialog, {
    type ConfirmRequest,
  } from "#lib/components/confirm-dialog.svelte";
  import CopyButton from "#lib/components/copy-button.svelte";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Table from "#lib/components/ui/table/index.js";
  import { accessTypeOrder } from "./access-rules.js";
  import GrantAccessSummary from "./GrantAccessSummary.svelte";

  /** `grants` are the ones this project holds on other projects' APIs. */
  let { app, grants }: { app: AppListItem; grants: AccessGrant[] } = $props();

  /** The grants this project holds on one API, shown as a single row. */
  interface LinkedApi {
    resource: AccessGrant["resource"];
    resourceApp: App;
    grants: AccessGrant[];
  }

  let linked = $derived.by(() => {
    const byResource = new Map<string, LinkedApi>();
    for (const grant of grants) {
      const id = grant.resource.resource_id;
      let entry = byResource.get(id);
      if (!entry) {
        entry = {
          resource: grant.resource,
          resourceApp: grant.resource_app,
          grants: [],
        };
        byResource.set(id, entry);
      }
      entry.grants.push(grant);
    }
    for (const entry of byResource.values()) {
      entry.grants.sort(
        (a, b) =>
          accessTypeOrder(a.access_type) - accessTypeOrder(b.access_type),
      );
    }
    return [...byResource.values()];
  });

  let confirming = $state<ConfirmRequest | null>(null);
  const remove = action();

  function onUnlink(entry: LinkedApi) {
    confirming = {
      title: `Unlink ${entry.resource.name} from ${app.name}?`,
      description:
        "This project will lose the access it has through this link. It may need to request access again, depending on the API's access policy.",
      action: "Unlink",
      onconfirm: async () => {
        await remove.run(async () => {
          try {
            await Promise.all(
              entry.grants.map((g) => deleteAccessGrant(g.grant_id)),
            );
          } finally {
            // Some grants may be gone even if another delete failed; show the real state.
            await invalidate("app:apps");
          }
        });
      },
    };
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>Linked APIs</Card.Title>
    <Card.Description>
      APIs from other projects that this project can use.
    </Card.Description>
  </Card.Header>
  <Card.Content class="space-y-4">
    <ErrorAlert error={remove.error} />
    {#if linked.length === 0}
      <p class="text-sm text-muted-foreground">
        This project isn't linked to any other projects' APIs. Find APIs in the
        <a href="/catalog" class="underline hover:text-foreground">
          Project Catalog
        </a>.
      </p>
    {:else}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>API</Table.Head>
            <Table.Head>Project</Table.Head>
            <Table.Head>Access</Table.Head>
            <Table.Head class="w-0">
              <span class="sr-only">Actions</span>
            </Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each linked as entry (entry.resource.resource_id)}
            <Table.Row>
              <Table.Cell>
                <div>{entry.resource.name}</div>
                <div class="flex items-center gap-1">
                  <code class="font-mono text-xs text-muted-foreground">
                    {entry.resource.uri}
                  </code>
                  <CopyButton
                    value={entry.resource.uri}
                    label="Copy URI for {entry.resource.name}"
                  />
                </div>
              </Table.Cell>
              <Table.Cell>
                <a
                  href="/catalog/apps/{encodeURIComponent(
                    entry.resourceApp.slug,
                  )}"
                  class="hover:underline"
                >
                  {entry.resourceApp.name}
                </a>
                <code class="block font-mono text-xs text-muted-foreground">
                  {entry.resourceApp.slug}
                </code>
              </Table.Cell>
              <Table.Cell>
                <GrantAccessSummary grants={entry.grants} />
              </Table.Cell>
              <Table.Cell>
                <div class="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost-destructive"
                    size="icon-sm"
                    aria-label="Unlink {entry.resource.name}"
                    title="Unlink"
                    disabled={remove.pending}
                    onclick={() => onUnlink(entry)}
                  >
                    <UnlinkIcon />
                  </Button>
                </div>
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    {/if}
  </Card.Content>
</Card.Root>

<ConfirmDialog bind:request={confirming} />
