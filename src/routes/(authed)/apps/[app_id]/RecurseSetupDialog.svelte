<script lang="ts">
  import { untrack } from "svelte";
  import { invalidate } from "$app/navigation";
  import CheckIcon from "@lucide/svelte/icons/check";
  import CopyIcon from "@lucide/svelte/icons/copy";
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
  import EyeIcon from "@lucide/svelte/icons/eye";
  import EyeOffIcon from "@lucide/svelte/icons/eye-off";
  import { putAppIdp, type AppListItem, type Idp } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Label } from "#lib/components/ui/label/index.js";

  const RECURSE_APPS_URL = "https://www.recurse.com/settings/apps";

  let {
    open = $bindable(false),
    app,
    recurse,
    onsaved,
  }: {
    open: boolean;
    app: AppListItem;
    recurse: Idp;
    onsaved?: () => void;
  } = $props();

  // Already connected: the dialog replaces credentials instead of walking through setup.
  let configured = $derived(app.idps.find((a) => a.idp_id === recurse.idp_id));

  let clientId = $state("");
  let clientSecret = $state("");
  let showSecret = $state(false);
  let copied = $state(false);
  const save = action();

  // Reset the form each time the dialog opens.
  $effect.pre(() => {
    if (open) {
      untrack(() => {
        clientId = configured?.client_id ?? "";
        clientSecret = "";
        showSecret = false;
        copied = false;
        save.clear();
      });
    }
  });

  async function copyRedirectUri() {
    await navigator.clipboard.writeText(recurse.redirect_uri);
    copied = true;
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    const saved = await save.run(() =>
      putAppIdp(app.app_id, recurse.idp_id, {
        client_id: clientId.trim(),
        client_secret: clientSecret.trim(),
      }),
    );
    if (saved) {
      open = false;
      await invalidate("app:apps");
      onsaved?.();
    }
  }
</script>

<!-- A copyable value, styled unlike the form's inputs so it doesn't read as a field to fill in. -->
{#snippet redirectUri()}
  <div class="flex items-center gap-1 rounded-md bg-muted py-1 pr-1 pl-3">
    <code class="min-w-0 flex-1 text-xs break-all">
      {recurse.redirect_uri}
    </code>
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Copy redirect URI"
      onclick={copyRedirectUri}
    >
      {#if copied}<CheckIcon />{:else}<CopyIcon />{/if}
    </Button>
  </div>
{/snippet}

<Dialog.Root bind:open>
  <Dialog.Content
    onOpenAutoFocus={(event) => {
      // When replacing, go straight to the fields; during setup the first step comes first.
      if (configured) {
        event.preventDefault();
        document.getElementById("recurse-client-secret")?.focus();
      }
    }}
  >
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>
          {configured
            ? "Edit Recurse OAuth credentials"
            : "Set up Sign in with Recurse"}
        </Dialog.Title>
        <Dialog.Description>
          {#if configured}
            Paste the <strong>ID</strong> and <strong>Secret</strong> from your
            <a
              href={RECURSE_APPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
            >
              Recurse app settings<ExternalLinkIcon class="size-3.5" />
            </a> below.
          {:else}
            Let Recursers sign in to {app.name} with their Recurse login.
          {/if}
        </Dialog.Description>
      </Dialog.Header>

      {#if configured}
        <div class="grid gap-2 rounded-lg border bg-muted/40 p-3">
          <p class="text-sm text-muted-foreground">
            Your Recurse app's <strong>Redirect URI</strong> must be:
          </p>
          {@render redirectUri()}
        </div>
      {:else}
        <ol
          class="list-decimal space-y-4 pl-5 text-sm marker:text-muted-foreground"
        >
          <li>
            Open your
            <a
              href={RECURSE_APPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 font-medium underline underline-offset-4"
            >
              Recurse app settings<ExternalLinkIcon class="size-3.5" />
            </a>
          </li>
          <li class="space-y-2">
            <p>
              Create a <strong class="font-medium">
                new OAuth application
              </strong>
              and set its
              <strong class="font-medium">Redirect URI</strong> to:
            </p>
            {@render redirectUri()}
          </li>
          <li>
            Paste the application's <strong class="font-medium"> ID </strong>
            and
            <strong class="font-medium">Secret</strong> below.
          </li>
        </ol>
      {/if}

      <div class="grid gap-2">
        <Label for="recurse-client-id">Client ID</Label>
        <Input
          id="recurse-client-id"
          bind:value={clientId}
          required
          autocomplete="off"
        />
      </div>
      <div class="grid gap-2">
        <Label for="recurse-client-secret">Client secret</Label>
        <!-- A masked text input rather than type="password", so password managers
             don't offer to fill or save the secret. -->
        <div class="flex gap-2">
          <Input
            id="recurse-client-secret"
            class={showSecret ? undefined : "[-webkit-text-security:disc]"}
            bind:value={clientSecret}
            required
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
          <Button
            variant="outline"
            size="icon"
            aria-label={showSecret
              ? "Hide client secret"
              : "Show client secret"}
            aria-pressed={showSecret}
            onclick={() => (showSecret = !showSecret)}
          >
            {#if showSecret}<EyeOffIcon />{:else}<EyeIcon />{/if}
          </Button>
        </div>
      </div>
      <ErrorAlert error={save.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button
          type="submit"
          disabled={save.pending || !clientId.trim() || !clientSecret.trim()}
        >
          {configured ? "Save credentials" : "Connect Recurse"}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
