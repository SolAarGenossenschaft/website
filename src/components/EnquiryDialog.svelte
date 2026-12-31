<script lang="ts">
  import * as Dialog from '$lib/components/ui/dialog/index.js';
  import { FormState } from '$lib/enquiry/form-state.svelte';
  import EnquiryForm from './EnquiryForm.svelte';

  let open = $state(false);
  let form = $state.raw(new FormState());
  /** The visitor has seen the confirmation: the next enquiry starts empty. */
  let confirmed = false;
  $effect(() => {
    if (open && form.result?.status === 'sent') confirmed = true;
  });
  let content = $state<HTMLElement | null>(null);
  let link: HTMLAnchorElement | null = null;

  /** Every link marked data-enquiry opens the dialog. Without this script it leads to /offerte. */
  function onclick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = (event.target as Element).closest<HTMLAnchorElement>('a[data-enquiry]');
    if (!target) return;
    event.preventDefault();
    link = target;
    if (confirmed) {
      form = new FormState();
      confirmed = false;
    }
    form.startedAt ||= Date.now();
    if (target.dataset.enquiry === 'mitglied') form.membership = true;
    open = true;
  }
</script>

<svelte:document {onclick} />

<Dialog.Root bind:open>
  <Dialog.Content
    bind:ref={content}
    class="bg-yellow text-navy flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-xl"
    onOpenAutoFocus={(event) => {
      // The dialog itself, so that its title is read out and no keyboard pops up.
      event.preventDefault();
      content?.focus();
    }}
    onCloseAutoFocus={(event) => {
      event.preventDefault();
      link?.focus();
    }}
  >
    <div class="min-h-0 overflow-y-auto p-6 sm:p-8">
      <Dialog.Title class="font-heading mb-6 pr-8 text-3xl font-light">Offerte anfragen</Dialog.Title>
      <EnquiryForm {form} />
    </div>
  </Dialog.Content>
</Dialog.Root>
