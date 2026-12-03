<script lang="ts">
  import "../app.css";
  import { onMount } from "svelte";
  import { removeSplash } from "#lib/splash.js";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();

  onMount(removeSplash);
</script>

<svelte:head>
  <title>Console</title>
</svelte:head>

{@render children()}
