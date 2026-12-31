<script lang="ts">
  import { onMount } from 'svelte';
  import MenuIcon from '@lucide/svelte/icons/menu';
  import * as Sheet from '$lib/components/ui/sheet/index.js';
  import { navigation } from '$lib/navigation';

  let open = $state(false);
  // The button does nothing before the script has loaded, so it says so.
  let ready = $state(false);
  onMount(() => (ready = true));
</script>

<Sheet.Root bind:open>
  <Sheet.Trigger
    disabled={!ready}
    aria-label="Menü"
    class="text-navy flex size-10 items-center justify-center"
  >
    <MenuIcon class="size-6" />
  </Sheet.Trigger>
  <Sheet.Content side="right">
    <Sheet.Header>
      <Sheet.Title>Menü</Sheet.Title>
    </Sheet.Header>
    <ul class="px-4">
      {#each navigation as { label, href } (href)}
        <li class="border-b">
          <a
            {href}
            onclick={() => (open = false)}
            class="text-navy block py-4 text-sm font-semibold tracking-[0.12em] uppercase"
          >
            {label}
          </a>
        </li>
      {/each}
    </ul>
  </Sheet.Content>
</Sheet.Root>
