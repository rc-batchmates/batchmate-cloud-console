<script lang="ts">
  import { invalidate } from "$app/navigation";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import CircleDashedIcon from "@lucide/svelte/icons/circle-dashed";
  import { deleteAppIdp, type AppListItem, type Idp } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ConfirmDialog, {
    type ConfirmRequest,
  } from "#lib/components/confirm-dialog.svelte";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import RecurseSetupDialog from "./RecurseSetupDialog.svelte";

  let { app, idps }: { app: AppListItem; idps: Idp[] } = $props();

  // The server has a single identity provider: Recurse.
  let recurse = $derived(idps[0]);
  let configured = $derived(app.idps.find((a) => a.idp_id === recurse?.idp_id));

  let setupOpen = $state(false);
  let confirming = $state<ConfirmRequest | null>(null);
  const remove = action();

  function onRemove() {
    if (!recurse) {
      return;
    }
    const idpId = recurse.idp_id;
    confirming = {
      title: "Turn off Sign in with Recurse?",
      description: `People won't be able to sign in to ${app.name} until it's set up again. Your OAuth application on Recurse isn't deleted.`,
      action: "Remove",
      confirmText: app.slug,
      onconfirm: async () => {
        const removed = await remove.run(async () => {
          await deleteAppIdp(app.app_id, idpId);
          return true;
        });
        if (removed) {
          await invalidate("app:apps");
        }
      },
    };
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>Sign in with Recurse</Card.Title>
    <Card.Description>
      Let Recursers sign in to {app.name} with their Recurse login.
    </Card.Description>
  </Card.Header>
  <Card.Content class="space-y-4">
    <ErrorAlert error={remove.error} />

    {#if !recurse}
      <p class="text-sm text-muted-foreground">
        Sign in with Recurse isn't available on this server.
      </p>
    {:else if configured}
      <div class="flex items-start gap-3">
        <CircleCheckIcon
          class="mt-0.5 size-5 shrink-0 text-green-600 dark:text-green-500"
        />
        <div>
          <p class="font-medium">Recurse sign-in is set up</p>
          <p class="text-sm text-muted-foreground">
            Recursers can sign in to {app.name} with their Recurse login.
          </p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onclick={() => (setupOpen = true)}>
          Edit OAuth credentials
        </Button>
        <Button
          variant="destructive"
          size="sm"
          onclick={onRemove}
          disabled={remove.pending}
        >
          Remove
        </Button>
      </div>
    {:else}
      <div class="flex items-start gap-3">
        <CircleDashedIcon
          class="mt-0.5 size-5 shrink-0 text-muted-foreground"
        />
        <div>
          <p class="font-medium">Recurse sign-in isn't set up</p>
          <p class="text-sm text-muted-foreground">
            Recursers can't sign in to {app.name} until you connect a Recurse app.
          </p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <Button size="sm" onclick={() => (setupOpen = true)}>
          Set up Sign in with Recurse
        </Button>
      </div>
    {/if}
  </Card.Content>
</Card.Root>

{#if recurse}
  <RecurseSetupDialog bind:open={setupOpen} {app} {recurse} />
{/if}

<ConfirmDialog bind:request={confirming} />
