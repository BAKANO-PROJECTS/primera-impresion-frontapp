<script setup lang="ts">
import { computed } from 'vue'
import { site, copy } from '@/config/site'
import { useLeadForm } from '@/composables/useLeadForm'
import LeadFormShell from './LeadFormShell.vue'
import FormField from './FormField.vue'
import FormSuccess from './FormSuccess.vue'
import { COUNTRIES, sanitizePhoneInput } from '@/utils/phone'

const { form, errors, loading, sent, submit, reset } = useLeadForm('access', site.autogestion.success)
const f = copy.forms

// Selección múltiple guardada como texto ("; " porque las opciones llevan comas): la API ya recibe products como string.
const products = computed({
  get: () => (form.products ? form.products.split('; ') : []),
  set: (list: string[]) => (form.products = list.join('; ')),
})

// Solo caracteres de teléfono; se corrige también el campo si se colaron otros.
function onPhone(event: Event) {
  const input = event.target as HTMLInputElement
  form.phone = sanitizePhoneInput(input.value)
  if (input.value !== form.phone) input.value = form.phone
}
</script>

<template>
  <FormSuccess v-if="sent" :message="site.autogestion.success" @again="reset" />
  <LeadFormShell
    v-else
    v-model:consent="form.consent"
    v-model:website="form.website"
    id-prefix="access"
    :submit-label="site.autogestion.submit"
    :loading="loading"
    :consent-error="errors.consent"
    @submit="submit"
  >
    <FormField id="access-name" :label="f.name" required :error="errors.name" v-slot="{ describedby, invalid }">
      <input id="access-name" v-model="form.name" autocomplete="name" :placeholder="f.placeholders.name" :aria-describedby="describedby" :aria-invalid="invalid" required />
    </FormField>
    <FormField id="access-company" :label="f.company" required :error="errors.company" v-slot="{ describedby, invalid }">
      <input id="access-company" v-model="form.company" autocomplete="organization" :placeholder="f.placeholders.company" :aria-describedby="describedby" :aria-invalid="invalid" required />
    </FormField>
    <FormField id="access-email" :label="f.email" required :error="errors.email" v-slot="{ describedby, invalid }">
      <input id="access-email" v-model="form.email" type="email" autocomplete="email" inputmode="email" :placeholder="f.placeholders.email" :aria-describedby="describedby" :aria-invalid="invalid" required />
    </FormField>
    <FormField id="access-phone" :label="f.whatsapp" required :error="errors.phone" v-slot="{ describedby, invalid }">
      <div class="phone">
        <select v-model="form.phoneCountry" class="phone__country" :aria-label="f.phoneCountry">
          <option v-for="c in COUNTRIES" :key="c.code" :value="c.code" :title="c.name">{{ c.code }} +{{ c.dial }}</option>
        </select>
        <input id="access-phone" :value="form.phone" type="tel" autocomplete="tel-national" inputmode="tel" :placeholder="f.placeholders.phone" :aria-describedby="describedby" :aria-invalid="invalid" required @input="onPhone" />
      </div>
    </FormField>
    <FormField id="access-frequency" :label="f.frequency" required :error="errors.frequency" v-slot="{ describedby, invalid }">
      <select id="access-frequency" v-model="form.frequency" :aria-describedby="describedby" :aria-invalid="invalid" required>
        <option value="" disabled>{{ f.select }}</option>
        <option v-for="option in site.autogestion.frequencies" :key="option" :value="option">{{ option }}</option>
      </select>
    </FormField>
    <FormField id="access-volume" :label="f.orderAmount" required :error="errors.orderAmount" v-slot="{ describedby, invalid }">
      <select id="access-volume" v-model="form.orderAmount" :aria-describedby="describedby" :aria-invalid="invalid" required>
        <option value="" disabled>{{ f.select }}</option>
        <option v-for="option in site.autogestion.orderAmounts" :key="option" :value="option">{{ option }}</option>
      </select>
    </FormField>
    <FormField id="access-model" :label="f.model" required :error="errors.model" v-slot="{ describedby, invalid }">
      <select id="access-model" v-model="form.model" :aria-describedby="describedby" :aria-invalid="invalid" required>
        <option value="" disabled>{{ f.select }}</option>
        <option v-for="option in site.autogestion.models" :key="option" :value="option">{{ option }}</option>
      </select>
    </FormField>
    <FormField id="access-products" class="field--wide" :label="f.products" required :error="errors.products" v-slot="{ describedby, invalid }">
      <div id="access-products" class="checks" role="group" :aria-label="f.products" :aria-describedby="describedby" :aria-invalid="invalid">
        <label v-for="option in site.autogestion.productOptions" :key="option" class="checks__item">
          <input v-model="products" type="checkbox" :value="option" />
          {{ option }}
        </label>
      </div>
    </FormField>
  </LeadFormShell>
</template>

<style scoped lang="scss">
// Prefijo del país pegado al número, sobre el mismo renglón del campo.
.phone {
  display: flex;
  align-items: stretch;
  gap: 0.75rem;

  &__country {
    flex: 0 0 auto;
    width: auto !important;
  }

  input {
    flex: 1;
    min-width: 0;
  }
}

:deep(.field--wide) {
  flex-basis: 100% !important;
}

.checks {
  @include flex(column, stretch, flex-start, 0.6rem);
  padding: 0.8rem 0;

  &__item {
    @include flex(row, center, flex-start, 0.7rem);
    margin: 0;
    font-size: $text-sm;
    color: var(--field-ink, #{$ink});
    cursor: pointer;
  }

  input {
    width: 1.2rem;
    height: 1.2rem;
    margin: 0;
    flex-shrink: 0;
    accent-color: $accent-deep;
  }
}
</style>
