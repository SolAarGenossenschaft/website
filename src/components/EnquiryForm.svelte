<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import * as Field from '$lib/components/ui/field/index.js';
  import { Input } from '$lib/components/ui/input/index.js';
  import { NativeSelect, NativeSelectOption } from '$lib/components/ui/native-select/index.js';
  import { Textarea } from '$lib/components/ui/textarea/index.js';
  import { FormState } from '$lib/enquiry/form-state.svelte';
  import type { Result } from '$lib/enquiry/handle';
  import { CANTONS, INTERESTS, parseEnquiry, type Enquiry } from '$lib/enquiry/schema';

  interface Props {
    /** Kept by the dialog; the page /offerte uses the four props below instead. */
    form?: FormState;
    values?: Record<string, string | string[]>;
    result?: Result;
    startedAt?: number;
    membership?: boolean;
  }
  let props: Props = $props();

  // The props describe the first state only, so they are read once.
  const form = untrack(() => {
    if (props.form) return props.form;
    const fresh = new FormState(props.values);
    fresh.result = props.result;
    fresh.startedAt = props.startedAt ?? 0;
    if (props.membership) fresh.membership = true;
    return fresh;
  });

  const CONTACT = 'kontakt@solaar.ch';
  const TIMEOUT_MS = 20_000;
  const uid = $props.id();

  let element = $state<HTMLFormElement>();
  let trap = $state<HTMLInputElement>();
  let thanks = $state<HTMLElement>();
  // Our own German messages replace the browser's as soon as the script runs.
  let scripted = $state(false);

  onMount(() => {
    scripted = true;
    // From here on both times come from the visitor's clock.
    if (!props.form) form.startedAt = Date.now();
  });

  const errors = $derived(form.result?.status === 'invalid' ? form.result.errors : {});
  const problem = $derived.by(() => {
    switch (form.result?.status) {
      case undefined:
      case 'sent':
      case 'invalid':
        return '';
      case 'limited':
        return 'Von deinem Anschluss kamen gerade mehrere Anfragen, darum haben wir diese nicht gesendet. Versuche es in zehn Minuten noch einmal';
      case 'rejected':
        return 'Unser Schutz vor Werbung hat deine Anfrage aufgehalten. Sie wurde nicht gesendet. Versuche es in ein paar Sekunden noch einmal';
      default:
        return 'Deine Anfrage konnte nicht gesendet werden. Versuche es später noch einmal';
    }
  });

  const id = (name: string) => `${uid}-${name}`;
  /** Connects a field with its error text. */
  const attrs = (name: keyof Enquiry) => ({
    id: id(name),
    name,
    'aria-invalid': errors[name] ? ('true' as const) : undefined,
    'aria-describedby': errors[name] ? id(`${name}-error`) : undefined,
  });

  async function post(data: FormData): Promise<Result> {
    try {
      const response = await fetch('/api/offerte', {
        method: 'POST',
        body: data,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const result = (await response.json()) as Result;
      if (result.status === 'sent' && response.ok) return result;
      if (result.status === 'invalid' && result.errors) return result;
      if (['rejected', 'limited', 'oversized'].includes(result.status)) return result;
      // Also for answers that are not from our endpoint.
      return { status: 'failed' };
    } catch {
      return { status: 'failed' };
    }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (form.sending) return;
    const data = new FormData(element);
    data.set('startedAt', String(form.startedAt));
    data.set('sentAt', String(Date.now()));

    const parsed = parseEnquiry(data);
    if (parsed.ok) {
      form.sending = true;
      form.result = undefined;
      form.result = await post(data);
      form.sending = false;
      // Whatever filled the trap field, the visitor cannot see it to empty it.
      if (trap) trap.value = '';
    } else {
      form.result = { status: 'invalid', errors: parsed.errors };
    }

    await tick();
    if (form.result.status === 'sent') thanks?.focus();
    if (form.result.status === 'invalid') element?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  }

  // The focus mark must also show on a field with an error.
  const focus = 'focus-visible:ring-blue aria-invalid:focus-visible:ring-blue focus-visible:border-blue';
  const control = `${focus} border-navy/60 text-navy h-11 bg-white px-3 text-base md:text-base`;
  const checkbox = 'accent-navy mt-0.5 size-5 shrink-0';
</script>

{#snippet error(name: keyof Enquiry)}
  {#if errors[name]}
    <p id={id(`${name}-error`)} class="text-destructive text-sm font-semibold">{errors[name]}</p>
  {/if}
{/snippet}

{#snippet label(name: keyof Enquiry, text: string, optional = false)}
  <Field.Label for={id(name)} class="text-base font-medium">
    <span>{text}{#if optional}<span class="font-normal">&nbsp;(freiwillig)</span>{/if}</span>
  </Field.Label>
{/snippet}

{#if form.result?.status === 'sent'}
  <div class="text-navy py-4">
    <h2 bind:this={thanks} tabindex="-1" class="font-heading text-3xl font-light outline-none">
      Danke für deine Anfrage!
    </h2>
    <p class="mt-4 text-base leading-7">Sie ist bei uns angekommen. Wir melden uns bei dir.</p>
    {#if !props.form}
      <p class="mt-6"><a href="/offerte" class="font-semibold underline">Weitere Anfrage senden</a></p>
    {/if}
  </div>
{:else}
  <form
    bind:this={element}
    method="post"
    action="/offerte"
    novalidate={scripted}
    onsubmit={submit}
    class="text-navy flex flex-col gap-5 text-base"
  >
    <Field.Field>
      {@render label('email', 'Deine E-Mail-Adresse')}
      <Input {...attrs('email')} type="email" required maxlength={200} autocomplete="email" bind:value={form.email} class={control} />
      {@render error('email')}
    </Field.Field>

    <fieldset class="flex flex-col gap-2" aria-describedby={errors.interests ? id('interests-error') : undefined}>
      <legend class="mb-2 font-medium">Ich interessiere mich für:</legend>
      {#each INTERESTS as interest, index (interest)}
        <label class="flex items-start gap-3">
          <input
            type="checkbox"
            name="interests"
            value={interest}
            bind:group={form.interests}
            aria-invalid={errors.interests && index === 0 ? 'true' : undefined}
            class={checkbox}
          />
          {interest}
        </label>
      {/each}
      <label class="mt-2 flex items-start gap-3">
        <input type="checkbox" name="membership" bind:checked={form.membership} class={checkbox} />
        Ich möchte Genossenschafter/in werden (Anteilschein CHF&nbsp;500)
      </label>
      {@render error('interests')}
    </fieldset>

    <div class="grid gap-5 sm:grid-cols-2">
      <Field.Field>
        {@render label('firstName', 'Vorname')}
        <Input {...attrs('firstName')} required maxlength={200} autocomplete="given-name" bind:value={form.firstName} class={control} />
        {@render error('firstName')}
      </Field.Field>
      <Field.Field>
        {@render label('lastName', 'Nachname')}
        <Input {...attrs('lastName')} required maxlength={200} autocomplete="family-name" bind:value={form.lastName} class={control} />
        {@render error('lastName')}
      </Field.Field>
    </div>

    <Field.Field>
      {@render label('street', 'Adresse')}
      <Input {...attrs('street')} required maxlength={200} autocomplete="street-address" bind:value={form.street} class={control} />
      {@render error('street')}
    </Field.Field>

    <div class="grid grid-cols-[7rem_1fr] gap-5">
      <Field.Field>
        {@render label('zip', 'PLZ')}
        <Input {...attrs('zip')} required maxlength={200} autocomplete="postal-code" bind:value={form.zip} class={control} />
        {@render error('zip')}
      </Field.Field>
      <Field.Field>
        {@render label('city', 'Ort')}
        <Input {...attrs('city')} required maxlength={200} autocomplete="address-level2" bind:value={form.city} class={control} />
        {@render error('city')}
      </Field.Field>
    </div>

    <Field.Field>
      {@render label('phone', 'Telefon', true)}
      <Input {...attrs('phone')} type="tel" maxlength={200} autocomplete="tel" bind:value={form.phone} class={control} />
      {@render error('phone')}
    </Field.Field>

    <div class="grid gap-5 sm:grid-cols-2">
      <Field.Field>
        {@render label('roof', 'Dachart', true)}
        <Input {...attrs('roof')} maxlength={200} bind:value={form.roof} class={control} />
        {@render error('roof')}
      </Field.Field>
      <Field.Field>
        {@render label('canton', 'Kanton', true)}
        <NativeSelect {...attrs('canton')} bind:value={form.canton} class="w-full [&_select]:h-11 [&_select]:border-navy/60 [&_select]:focus-visible:ring-blue [&_select]:bg-white [&_select]:px-3 [&_select]:text-base">
          <NativeSelectOption value="">Bitte wählen</NativeSelectOption>
          {#each CANTONS as canton (canton)}
            <NativeSelectOption value={canton}>{canton}</NativeSelectOption>
          {/each}
        </NativeSelect>
        {@render error('canton')}
      </Field.Field>
    </div>

    <Field.Field>
      {@render label('message', 'Nachricht', true)}
      <Textarea {...attrs('message')} maxlength={5000} rows={4} bind:value={form.message} class={`${control} h-auto min-h-28 py-2`} />
      {@render error('message')}
    </Field.Field>

    <!-- Trap for robots: people do not see this field, and whoever fills it is told that nothing was sent. -->
    <div hidden>
      <label>Bitte leer lassen <input bind:this={trap} name="website" autocomplete="off" tabindex="-1" /></label>
    </div>
    <input type="hidden" name="startedAt" value={form.startedAt} />

    {#if problem}
      <p role="alert" class="border-destructive border-l-4 bg-white p-4">
        {problem} oder schreibe an
        <a href="mailto:{CONTACT}" class="font-semibold underline">{CONTACT}</a>. Deine Angaben sind noch da.
      </p>
    {/if}

    <button
      disabled={form.sending}
      class="bg-navy hover:bg-blue px-8 py-4 text-xs font-bold tracking-[0.15em] text-white uppercase transition-colors"
    >
      {form.sending ? 'Wird gesendet …' : 'Absenden'}
    </button>
    <p class="text-sm">
      Wie wir mit deinen Angaben umgehen, steht im
      <a href="/datenschutz" target="_blank" class="underline">Datenschutz (neues Fenster)</a>.
    </p>
  </form>
{/if}
