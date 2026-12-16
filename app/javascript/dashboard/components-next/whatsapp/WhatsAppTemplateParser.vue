<script setup>
/**
 * Fills and sends a WhatsApp message template.
 * The message is shown as the customer gets it and its variables are filled in place; media and button
 * parameters, which are not part of the text, have their own fields below it.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { isWhatsAppComplete } from '@chatwoot/utils';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import TemplateMessageText from './TemplateMessageText.vue';
import {
  buildTemplateParameters,
  COMPONENT_TYPES,
  MEDIA_FORMATS,
  findComponentByType,
  renderTemplatePreview,
} from 'dashboard/helper/templateHelper';
import {
  firstName,
  nameVariables,
  templateTitle,
} from 'dashboard/helper/templateComposer';

const props = defineProps({
  template: {
    type: Object,
    default: () => ({}),
    validator: value => {
      if (!value || typeof value !== 'object') return false;
      if (!value.components || !Array.isArray(value.components)) return false;
      return true;
    },
  },
  sendRenderedContent: {
    type: Boolean,
    default: false,
  },
  // Fills the blank that greets the customer.
  contactName: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['sendMessage', 'resetTemplate']);

const MEDIA_ICONS = {
  IMAGE: 'i-lucide-image',
  VIDEO: 'i-lucide-video',
  DOCUMENT: 'i-lucide-file-text',
};
const BUTTON_ICONS = {
  URL: 'i-lucide-external-link',
  PHONE_NUMBER: 'i-lucide-phone',
  COPY_CODE: 'i-lucide-copy',
};

const { t } = useI18n();

const processedParams = ref({});
const messageRef = useTemplateRef('messageRef');

const componentOf = type => findComponentByType(props.template, type);

const header = computed(() => componentOf(COMPONENT_TYPES.HEADER));
const mediaFormat = computed(() =>
  MEDIA_FORMATS.includes(header.value?.format) ? header.value.format : ''
);
const headerText = computed(() =>
  header.value?.format === 'TEXT' ? header.value.text || '' : ''
);
const bodyText = computed(() => componentOf(COMPONENT_TYPES.BODY)?.text || '');
const footerText = computed(() => componentOf('FOOTER')?.text || '');
const buttons = computed(
  () => componentOf(COMPONENT_TYPES.BUTTONS)?.buttons || []
);
const buttonIcon = ({ type }) =>
  BUTTON_ICONS[type?.toUpperCase()] || 'i-lucide-reply';

const categoryLabel = computed(() => {
  const category = props.template.category?.toUpperCase();
  return ['MARKETING', 'UTILITY'].includes(category)
    ? t(`WHATSAPP_TEMPLATES.PARSER.CATEGORIES.${category}`)
    : '';
});

const mediaLabel = computed(() =>
  mediaFormat.value
    ? t(`WHATSAPP_TEMPLATES.PARSER.MEDIA.${mediaFormat.value}`)
    : ''
);

// Buttons whose link or code changes from one message to the next.
const buttonFields = computed(() =>
  (processedParams.value.buttons || [])
    .map((params, index) => ({ params, index }))
    .filter(({ params }) => params)
    .map(({ params, index }) => ({
      params,
      index,
      label: t(
        params.type === 'copy_code'
          ? 'WHATSAPP_TEMPLATES.PARSER.BUTTON_CODE_LABEL'
          : 'WHATSAPP_TEMPLATES.PARSER.BUTTON_LINK_LABEL',
        { button: buttons.value[index]?.text || index + 1 }
      ),
      // The fixed part of the link, so it is clear what is missing from it.
      hint: params.url?.replace(/\{\{[^}]+\}\}/g, '…') || '',
    }))
);

const renderedTemplate = computed(() =>
  renderTemplatePreview(bodyText.value, processedParams.value.body || {})
);

const missingCount = computed(() => {
  const { body = {}, header: headerParams = {} } = processedParams.value;
  const required = [
    ...Object.values(body),
    ...(mediaFormat.value
      ? [headerParams.media_url]
      : Object.values(headerParams)),
    ...buttonFields.value.map(({ params }) => params.parameter),
  ];
  return required.filter(value => !value).length;
});

// Completeness validation is shared with the mobile app via @chatwoot/utils; it accepts a template whose only
// blank is in a button, which WhatsApp refuses, so the count is checked too.
const isFormInvalid = computed(
  () =>
    missingCount.value > 0 ||
    !isWhatsAppComplete(props.template, processedParams.value)
);

const greetContact = (params, text) => {
  const name = firstName(props.contactName);
  if (!params || !name) return;
  nameVariables(text)
    .filter(key => key in params)
    .forEach(key => {
      params[key] = name;
    });
};

const focusFirstBlank = async () => {
  await nextTick();
  const blanks = messageRef.value?.querySelectorAll('[data-template-blank]');
  [...(blanks || [])]
    .find(input => !input.value)
    ?.focus({ preventScroll: true });
};

const initializeTemplateParameters = () => {
  const params = buildTemplateParameters(props.template);
  greetContact(params.body, bodyText.value);
  if (!mediaFormat.value) greetContact(params.header, headerText.value);
  processedParams.value = params;
  focusFirstBlank();
};

const sendMessage = () => {
  if (isFormInvalid.value) return;

  const { name, category, language, namespace } = props.template;

  emit('sendMessage', {
    message: props.sendRenderedContent
      ? renderedTemplate.value
      : bodyText.value,
    pendingMessageContent: renderedTemplate.value,
    templateParams: {
      name,
      category,
      language,
      namespace,
      content_mode: props.sendRenderedContent ? 'rendered' : 'raw_template',
      processed_params: processedParams.value,
    },
  });
};

const resetTemplate = () => emit('resetTemplate');

onMounted(initializeTemplateParameters);

watch(() => props.template, initializeTemplateParameters, { deep: true });

defineExpose({
  processedParams,
  renderedTemplate,
  missingCount,
  isFormInvalid,
  sendMessage,
});
</script>

<template>
  <div class="flex flex-col min-h-0">
    <header class="flex items-center gap-2 px-5 py-3">
      <div class="flex-1 min-w-0">
        <h3
          class="mb-0 text-sm font-medium truncate text-n-slate-12"
          :title="template.name"
        >
          {{ templateTitle(template.name) }}
        </h3>
      </div>
      <span
        v-if="categoryLabel"
        class="px-2 py-0.5 text-xs rounded-full shrink-0 bg-n-alpha-2 text-n-slate-11"
      >
        {{ categoryLabel }}
      </span>
    </header>

    <div
      ref="messageRef"
      class="flex flex-col flex-1 min-h-0 gap-5 px-5 pt-1 pb-5 overflow-y-auto overscroll-contain"
    >
      <div
        class="w-full max-w-[30rem] text-sm leading-[1.375rem] rounded-2xl ltr:rounded-tr-md rtl:rounded-tl-md bg-n-solid-blue text-n-slate-12"
        data-testid="template-message"
      >
        <div class="flex flex-col gap-2 px-4 py-3">
          <div
            v-if="mediaFormat"
            class="flex flex-col items-center justify-center gap-2 -mx-2 -mt-1 text-sm rounded-xl min-h-28 bg-n-alpha-2 text-n-slate-11"
          >
            <img
              v-if="
                mediaFormat === 'IMAGE' && processedParams.header?.media_url
              "
              :src="processedParams.header.media_url"
              :alt="mediaLabel"
              class="object-contain w-full max-h-56 rounded-xl"
            />
            <template v-else>
              <Icon :icon="MEDIA_ICONS[mediaFormat]" class="size-6" />
              {{ processedParams.header?.media_name || mediaLabel }}
            </template>
          </div>
          <TemplateMessageText
            v-if="headerText"
            :model-value="processedParams.header"
            :text="headerText"
            class="text-base font-semibold"
            @update:model-value="processedParams.header = $event"
          />
          <TemplateMessageText
            :model-value="processedParams.body"
            :text="bodyText"
            @update:model-value="processedParams.body = $event"
          />
          <p v-if="footerText" class="mb-0 text-xs text-n-slate-11">
            {{ footerText }}
          </p>
        </div>
        <div
          v-for="button in buttons"
          :key="button.text"
          class="flex items-center justify-center gap-2 px-4 py-2.5 font-medium border-t border-n-strong text-n-blue-11"
        >
          <Icon :icon="buttonIcon(button)" class="shrink-0 size-4" />
          <span class="truncate">{{ button.text }}</span>
        </div>
      </div>

      <div
        v-if="mediaFormat || buttonFields.length"
        class="flex flex-col gap-4 w-full max-w-[30rem]"
      >
        <Input
          v-if="mediaFormat"
          :model-value="processedParams.header?.media_url || ''"
          type="url"
          :label="
            t('WHATSAPP_TEMPLATES.PARSER.MEDIA_LINK_LABEL', {
              type: mediaLabel,
            })
          "
          placeholder="https://"
          @update:model-value="processedParams.header.media_url = $event"
        />
        <Input
          v-if="mediaFormat === 'DOCUMENT'"
          :model-value="processedParams.header?.media_name || ''"
          :label="t('WHATSAPP_TEMPLATES.PARSER.DOCUMENT_NAME_LABEL')"
          :placeholder="
            t('WHATSAPP_TEMPLATES.PARSER.DOCUMENT_NAME_PLACEHOLDER')
          "
          @update:model-value="processedParams.header.media_name = $event"
        />
        <Input
          v-for="{ params, index, label, hint } in buttonFields"
          :key="`button-${index}`"
          v-model="params.parameter"
          :label="label"
          :message="hint"
        />
      </div>
    </div>

    <slot
      name="actions"
      :send-message="sendMessage"
      :reset-template="resetTemplate"
      :missing-count="missingCount"
      :disabled="isFormInvalid"
    />
  </div>
</template>
