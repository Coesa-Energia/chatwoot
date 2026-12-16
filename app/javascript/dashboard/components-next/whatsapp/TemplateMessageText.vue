<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  messageSegments,
  nameVariables,
  templateTitle,
} from 'dashboard/helper/templateComposer';

// Coesa: the text of a template with its blanks filled in place.
const props = defineProps({
  text: { type: String, default: '' },
});
const values = defineModel({ type: Object, default: () => ({}) });

const { t } = useI18n();

const segments = computed(() => messageSegments(props.text));
const nameKeys = computed(() => nameVariables(props.text));

const placeholderFor = key => {
  if (nameKeys.value.includes(key)) {
    return t('WHATSAPP_TEMPLATES.PARSER.BLANK_NAME');
  }
  return /^\d+$/.test(key)
    ? t('WHATSAPP_TEMPLATES.PARSER.BLANK')
    : templateTitle(key);
};
const updateValue = (key, value) => {
  values.value = { ...values.value, [key]: value };
};
</script>

<template>
  <!-- One line on purpose: the text keeps its own line breaks (pre-wrap). -->
  <!-- prettier-ignore -->
  <div class="whitespace-pre-wrap break-words">
<template
      v-for="(segment, index) in segments"
      :key="index"
    >
<input
        v-if="segment.key"
        type="text"
        class="template-blank reset-base"
        :class="{ 'is-empty': !values[segment.key], 'font-semibold': segment.bold }"
        data-template-blank
        :value="values[segment.key]"
        :size="Math.max((values[segment.key] || placeholderFor(segment.key)).length, 4)"
        :placeholder="placeholderFor(segment.key)"
        :aria-label="t('WHATSAPP_TEMPLATES.PARSER.VARIABLE_PLACEHOLDER', { variable: placeholderFor(segment.key) })"
        @input="updateValue(segment.key, $event.target.value)"
      /><strong v-else-if="segment.bold" class="font-semibold">{{ segment.text }}</strong><template v-else>{{ segment.text }}</template>
</template>
</div>
</template>

<style scoped>
.template-blank {
  field-sizing: content;
  @apply inline-block max-w-full h-auto m-0 px-1.5 py-0 align-baseline rounded text-[length:inherit] leading-[inherit] text-n-slate-12 bg-n-alpha-2 border-0 outline outline-1 -outline-offset-1 outline-n-weak transition-colors duration-150 hover:outline-n-slate-7 focus:outline-2 focus:outline-n-brand placeholder:text-n-amber-11 placeholder:opacity-100;
}

.template-blank.is-empty {
  @apply bg-n-amber-3 outline-n-amber-7 focus:outline-n-brand;
}
</style>
