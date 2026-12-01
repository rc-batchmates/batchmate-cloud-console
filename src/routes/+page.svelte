<script lang="ts">
  import LoaderCircleIcon from "@lucide/svelte/icons/loader-circle";
  import logo from "#lib/assets/logo.png";
  import { cloud, octopus } from "./batchmate-ascii.js";

  let submitting = $state(false);

  // Tiles are 52ch × 12em at 10px. Over-estimate the count (a monospace ch
  // is ~6px; assume 5) and let the backdrop clip the overflow.
  let innerWidth = $state(0);
  let innerHeight = $state(0);
  let cols = $derived(Math.ceil(innerWidth / (52 * 5)) + 2);
  let rows = $derived(Math.ceil(innerHeight / 120) + 2);
</script>

<svelte:window
  bind:innerWidth
  bind:innerHeight
  onpageshow={(e) => {
    if (e.persisted) submitting = false;
  }}
/>

<main
  class="relative flex min-h-dvh items-center justify-center bg-[#0a0f1c] font-sans max-[32rem]:bg-[#111827]"
>
  <div
    aria-hidden="true"
    class="pointer-events-none fixed inset-0 overflow-hidden font-['Batchmate_ASCII',monospace] text-[10px] text-cyan-400 select-none max-[32rem]:text-slate-400"
  >
    {#each { length: rows }, row (row)}
      <div class={["flex", row % 2 === 1 && "-ml-[26ch]"]}>
        {#each { length: cols }, col (col)}
          <div class="relative h-[12em] w-[52ch] shrink-0">
            <pre
              class="absolute m-0 font-[inherit] leading-[1.25em] opacity-25"
              style:top="{cloud.top * 1.25}em"
              style:left="{cloud.left}ch">{cloud.text}</pre>
            <pre
              class="absolute m-0 font-[inherit] text-[0.25em] leading-[1.25em] opacity-10"
              style:top="{octopus.top * 1.25}em"
              style:left="{octopus.left}ch">{octopus.text}</pre>
          </div>
        {/each}
      </div>
    {/each}
  </div>
  <div
    class="relative flex w-full max-w-md flex-col gap-12 rounded-xl px-10 py-12 min-[32rem]:border min-[32rem]:border-[#243042] min-[32rem]:bg-[#111827] max-[32rem]:px-6"
  >
    <img
      src={logo}
      alt=""
      class="w-full rounded-lg ring-1 ring-white/10 [image-rendering:pixelated]"
    />
    <div class="flex flex-col gap-6">
      <h1 class="text-center text-2xl font-semibold tracking-tight text-balance text-[#f1f5f9]">
        Welcome to Batchmate Cloud
      </h1>
      <form
        method="get"
        action="/api/auth/login"
        data-sveltekit-reload
        class="px-6"
        onsubmit={(e) => {
          if (submitting) e.preventDefault();
          submitting = true;
        }}
      >
        <button
          type="submit"
          aria-disabled={submitting}
          aria-busy={submitting}
          class="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent bg-[#22d3ee] px-2.5 text-center text-base font-semibold text-[#0a0f1c] transition-all outline-none hover:bg-[#22d3ee]/80 focus-visible:border-[#22d3ee] focus-visible:ring-3 focus-visible:ring-[#22d3ee]/50 active:translate-y-px aria-disabled:cursor-wait aria-disabled:opacity-60 aria-disabled:hover:bg-[#22d3ee] aria-disabled:active:translate-y-0"
        >
          <span class="relative">
            {#if submitting}
              <LoaderCircleIcon
                aria-hidden="true"
                class="absolute top-1/2 right-full mr-2 size-5 -translate-y-1/2 motion-safe:animate-spin"
              />
            {/if}
            Sign in with Recurse
          </span>
        </button>
      </form>
    </div>
  </div>
</main>
