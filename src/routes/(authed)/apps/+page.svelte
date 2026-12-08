<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import CheckIcon from "@lucide/svelte/icons/check";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import RefreshCwIcon from "@lucide/svelte/icons/refresh-cw";
  import { ApiError, SLUG_MAX_LENGTH, SLUG_PATTERN, createApp, generateAppSlug } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import * as InputGroup from "#lib/components/ui/input-group/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import * as Table from "#lib/components/ui/table/index.js";
  import { slugify } from "#lib/utils.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  let open = $state(false);
  let name = $state("");
  let slug = $state("");
  let suggesting = $state(false);
  let suggestFailed = $state(false);
  // Identifies the latest suggestion request, so responses to older ones are ignored.
  let suggestion = 0;
  // While true, the slug follows the name. Typing a slug or asking for another one turns this off.
  let followName = true;
  // Random slug to fall back on while the name can't be turned into one.
  let fallbackSlug = "";
  let slugTaken = $state(false);
  let slugInput = $state<HTMLInputElement | null>(null);
  const create = action();

  function cancelSuggestion() {
    suggestion++;
    suggesting = false;
    suggestFailed = false;
  }

  function setSlug(value: string) {
    if (value !== slug) slugTaken = false;
    slug = value;
  }

  function updateSlugFromName() {
    if (!followName || create.pending) return;
    const fromName = slugify(name).slice(0, SLUG_MAX_LENGTH).replace(/-$/, "");
    const suggested = fromName || fallbackSlug;
    if (suggested) suggestFailed = false;
    setSlug(suggested);
  }

  function onNameInput(event: Event & { currentTarget: HTMLInputElement }) {
    name = event.currentTarget.value;
    updateSlugFromName();
  }

  function onSlugInput(event: Event & { currentTarget: HTMLInputElement }) {
    cancelSuggestion();
    slugTaken = false;
    followName = event.currentTarget.value === "";
  }

  async function generateSlug() {
    cancelSuggestion();
    const current = suggestion;
    suggesting = true;
    try {
      const suggested = await generateAppSlug();
      if (current !== suggestion) return;
      fallbackSlug = suggested;
      if (followName) updateSlugFromName();
      else setSlug(suggested);
    } catch {
      if (current === suggestion) suggestFailed = !(followName && slug);
    } finally {
      if (current === suggestion) suggesting = false;
    }
  }

  function suggestAnother() {
    followName = false;
    void generateSlug();
  }

  function startCreate() {
    name = "";
    slug = "";
    followName = true;
    fallbackSlug = "";
    slugTaken = false;
    create.clear();
    open = true;
    void generateSlug();
  }

  // `/apps?new` (e.g. from the dashboard) opens the create dialog straight away.
  onMount(() => {
    if (!page.url.searchParams.has("new")) return;
    startCreate();
    const url = new URL(page.url.href);
    url.searchParams.delete("new");
    void goto(url, { state: page.state, shallow: true, replace: true });
  });

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    cancelSuggestion();
    slugTaken = false;
    const submitted = slug;
    const app = await create.run(async () => {
      try {
        return await createApp({ name: name.trim(), slug: submitted });
      } catch (e) {
        // The only conflict possible when creating a project is the slug.
        if (!(e instanceof ApiError && e.status === 409)) throw e;
        slugTaken = slug === submitted;
        if (slugTaken) slugInput?.focus();
        return undefined;
      }
    });
    if (app) {
      open = false;
      await goto(`/apps/${app.app_id}`, { invalidate: ["app:apps"] });
    }
  }
</script>

<svelte:head>
  <title>My Projects · Console</title>
</svelte:head>

<div class="flex items-center justify-between gap-4">
  <h1 class="text-2xl font-semibold">My Projects</h1>
  <Button onclick={startCreate}><PlusIcon data-icon="inline-start" />Create project</Button>
</div>

<Card.Root>
  <Card.Content>
    {#if data.apps.length === 0}
      <p class="text-sm text-muted-foreground">You don't have any projects yet.</p>
    {:else}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Project</Table.Head>
            <Table.Head class="text-center">Apps</Table.Head>
            <Table.Head class="text-center">Sign in with Recurse</Table.Head>
            <Table.Head class="text-center">APIs</Table.Head>
            <Table.Head class="text-center">Collaborators</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each data.apps as app (app.app_id)}
            <Table.Row class="relative cursor-pointer">
              <Table.Cell>
                <a class="block font-medium after:absolute after:inset-0" href="/apps/{app.app_id}"
                  >{app.name}</a
                >
                <code class="block font-mono text-xs text-muted-foreground">{app.slug}</code>
              </Table.Cell>
              <Table.Cell class="text-center">{app.clients.length}</Table.Cell>
              <Table.Cell class="text-center">
                {#if app.idps.length > 0}
                  <CheckIcon class="mx-auto size-4" aria-label="On" />
                {:else}
                  <span class="sr-only">Off</span>
                {/if}
              </Table.Cell>
              <Table.Cell class="text-center">{app.resources.length}</Table.Cell>
              <Table.Cell class="text-center">{app.owners.length}</Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    {/if}
  </Card.Content>
</Card.Root>

<Dialog.Root bind:open>
  <Dialog.Content>
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>Create project</Dialog.Title>
      </Dialog.Header>
      <div class="grid gap-2">
        <Label for="app-title">Name</Label>
        <Input
          id="app-title"
          bind:value={name}
          oninput={onNameInput}
          required
          maxlength={200}
          pattern=".*\S.*"
          title="Enter a name that isn't only spaces"
          placeholder="Pairing Bot"
          aria-describedby="app-title-description"
        />
        <p id="app-title-description" class="text-xs text-muted-foreground">
          The name Recursers will see in the Project Catalog.
        </p>
      </div>
      <div class="grid gap-2">
        <Label for="app-slug">Slug</Label>
        <InputGroup.Root>
          <InputGroup.Input
            id="app-slug"
            bind:ref={slugInput}
            bind:value={slug}
            oninput={onSlugInput}
            aria-invalid={slugTaken}
            required
            maxlength={SLUG_MAX_LENGTH}
            pattern={SLUG_PATTERN}
            title="Lowercase letters, numbers, and single hyphens"
            placeholder={suggesting ? "Generating…" : undefined}
            autocomplete="off"
            autocapitalize="none"
            autocorrect="off"
            spellcheck={false}
            aria-describedby="app-slug-description app-slug-status"
          />
          <InputGroup.Addon align="inline-end">
            <InputGroup.Button
              size="icon-xs"
              aria-label="Suggest another slug"
              title="Suggest another slug"
              disabled={suggesting || create.pending}
              onclick={suggestAnother}
            >
              <RefreshCwIcon />
            </InputGroup.Button>
          </InputGroup.Addon>
        </InputGroup.Root>
        <p id="app-slug-description" class="text-xs text-muted-foreground">
          A unique, readable ID used in your project's catalog link. Use lowercase letters, numbers,
          and single hyphens.
        </p>
        <p id="app-slug-status" role="status" class="text-xs text-destructive empty:hidden">
          {#if slugTaken}This slug is already in use. Choose another.{:else if suggestFailed}Couldn't
            suggest a slug. Enter one or try again.{/if}
        </p>
      </div>
      <ErrorAlert error={create.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button type="submit" disabled={create.pending}>Create project</Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
