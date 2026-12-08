<script lang="ts">
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
  import InfoIcon from "@lucide/svelte/icons/info";
  import * as HoverCard from "#lib/components/ui/hover-card/index.js";
  import { describeOwner, isOwnedBy, type CatalogResource } from "#lib/api.js";
  import CopyButton from "#lib/components/copy-button.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Table from "#lib/components/ui/table/index.js";
  import {
    accessTypeLabel,
    accessTypeOrder,
    summarizeOpen,
  } from "../../../apps/[app_id]/access-rules.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let app = $derived(data.app);
  let isOwner = $derived(isOwnedBy(app, data.session.user_id));

  /** The access types on an API granted to all projects, in ACCESS_TYPES order. */
  const openTypes = (resource: CatalogResource) =>
    resource.access_grants
      .filter((g) => g.any_app)
      .map((g) => g.access_type)
      .sort((a, b) => accessTypeOrder(a) - accessTypeOrder(b));
</script>

<svelte:head>
  <title>{app.name} · Project Catalog · Console</title>
</svelte:head>

<div class="space-y-2">
  <nav aria-label="Breadcrumb">
    <ol class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
      <li><a href="/catalog" class="hover:text-foreground hover:underline">Project Catalog</a></li>
      <li aria-hidden="true">/</li>
      <li aria-current="page" class="truncate text-foreground">{app.name}</li>
    </ol>
  </nav>
  <div class="flex items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <h1 class="text-2xl font-semibold">{app.name}</h1>
      {#if isOwner}
        <Badge variant="secondary">Yours</Badge>
      {/if}
    </div>
    {#if isOwner}
      <Button variant="outline" href="/apps/{app.app_id}">Manage</Button>
    {/if}
  </div>
</div>

<Card.Root>
  <Card.Header>
    <Card.Title>Details</Card.Title>
  </Card.Header>
  <Card.Content>
    <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      <dt class="text-muted-foreground">Slug</dt>
      <dd><code class="font-mono">{app.slug}</code></dd>
      <dt class="text-muted-foreground">Collaborators</dt>
      <dd>
        <ul>
          {#each app.owners as owner (owner.user_id)}
            <li title={owner.user_id}>{describeOwner(owner)}</li>
          {/each}
        </ul>
      </dd>
    </dl>
  </Card.Content>
</Card.Root>

<Card.Root>
  <Card.Header>
    <Card.Title>Apps</Card.Title>
  </Card.Header>
  <Card.Content>
    {#if app.clients.length === 0}
      <p class="text-sm text-muted-foreground">This project has no apps.</p>
    {:else}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Name</Table.Head>
            <Table.Head>Start URL</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each app.clients as client (client.client_id)}
            <Table.Row>
              <Table.Cell>
                {#if client.start_url}
                  <a
                    href={client.start_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="font-medium hover:underline"
                  >
                    {client.name}
                  </a>
                {:else}
                  {client.name}
                {/if}
              </Table.Cell>
              <Table.Cell>
                {#if client.start_url}
                  <a
                    href={client.start_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 hover:underline"
                  >
                    <span class="truncate">{client.start_url}</span>
                    <ExternalLinkIcon class="size-3.5 shrink-0" aria-hidden="true" />
                    <span class="sr-only">(opens in a new tab)</span>
                  </a>
                {:else}
                  <span class="text-muted-foreground">—</span>
                {/if}
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    {/if}
  </Card.Content>
</Card.Root>

<Card.Root>
  <Card.Header>
    <Card.Title>APIs</Card.Title>
  </Card.Header>
  <Card.Content>
    {#if app.resources.length === 0}
      <p class="text-sm text-muted-foreground">This project has no APIs.</p>
    {:else}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Name</Table.Head>
            <Table.Head>API URI</Table.Head>
            <Table.Head>Access</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each app.resources as resource (resource.resource_id)}
            {@const types = openTypes(resource)}
            {@const summary = summarizeOpen(types)}
            <Table.Row>
              <Table.Cell>{resource.name}</Table.Cell>
              <Table.Cell>
                <div class="flex items-center gap-1">
                  <code class="font-mono">{resource.uri}</code>
                  <CopyButton value={resource.uri} label="Copy URI for {resource.name}" />
                </div>
              </Table.Cell>
              <Table.Cell class="whitespace-normal">
                {#if types.length > 0}
                  <div class="flex flex-wrap items-center gap-1">
                    {#if summary}
                      <span class="mr-1">{summary}</span>
                    {/if}
                    {#each types.filter((t) => !summary || t === "autonomous") as type (type)}
                      <Badge variant="secondary">{accessTypeLabel(type)}</Badge>
                    {/each}
                  </div>
                {:else}
                  <div class="flex items-center gap-1 text-muted-foreground">
                    Only linked projects
                    <HoverCard.Root>
                      <HoverCard.Trigger>
                        {#snippet child({ props })}
                          <button
                            {...props}
                            type="button"
                            class="inline-flex rounded-sm p-0.5 hover:text-foreground"
                            aria-label="How to get access to {resource.name}"
                          >
                            <InfoIcon class="size-3.5" aria-hidden="true" />
                          </button>
                        {/snippet}
                      </HoverCard.Trigger>
                      <HoverCard.Content align="start">
                        To use this API, reach out to the project's collaborators on Zulip.
                      </HoverCard.Content>
                    </HoverCard.Root>
                  </div>
                {/if}
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    {/if}
  </Card.Content>
</Card.Root>
