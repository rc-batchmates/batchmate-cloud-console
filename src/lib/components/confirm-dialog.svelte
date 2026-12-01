<script lang="ts" module>
  export interface ConfirmRequest {
    title: string;
    description: string;
    action: string;
    /** When set, the action stays disabled until this exact text is typed. */
    confirmText?: string;
    onconfirm: () => unknown;
  }
</script>

<script lang="ts">
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Label } from "#lib/components/ui/label/index.js";

  /** Set to a request to open the dialog; it's reset to null when closed. */
  let { request = $bindable() }: { request: ConfirmRequest | null } = $props();

  // Keep showing the last request while the dialog animates closed.
  let last: ConfirmRequest | null = null;
  let shown = $derived.by(() => (last = request ?? last));

  let typed = $state("");
  // Start each new request with an empty confirmation field.
  $effect.pre(() => {
    void request;
    typed = "";
  });
  let blocked = $derived(!!request?.confirmText && typed !== request.confirmText);

  function confirm() {
    if (blocked) {
      return;
    }
    const current = request;
    request = null;
    current?.onconfirm();
  }
</script>

<AlertDialog.Root
  bind:open={
    () => request !== null,
    (open) => {
      if (!open) request = null;
    }
  }
>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>{shown?.title}</AlertDialog.Title>
      <AlertDialog.Description>{shown?.description}</AlertDialog.Description>
    </AlertDialog.Header>
    {#if shown?.confirmText}
      <form
        class="grid gap-2"
        onsubmit={(event) => {
          event.preventDefault();
          confirm();
        }}
      >
        <Label for="confirm-text" class="block font-normal">
          Type <strong class="font-semibold">{shown.confirmText}</strong> to confirm.
        </Label>
        <Input
          id="confirm-text"
          bind:value={typed}
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
        />
      </form>
    {/if}
    <AlertDialog.Footer>
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action variant="destructive" onclick={confirm} disabled={blocked}
        >{shown?.action}</AlertDialog.Action
      >
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
