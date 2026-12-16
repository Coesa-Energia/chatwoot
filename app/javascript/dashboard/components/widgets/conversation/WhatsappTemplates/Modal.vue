<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import WhatsAppTemplateParser from 'dashboard/components-next/whatsapp/WhatsAppTemplateParser.vue';
import { firstName } from 'dashboard/helper/templateComposer';
import TemplatesList from './TemplatesList.vue';

const props = defineProps({
  inboxId: {
    type: Number,
    default: undefined,
  },
  contactName: {
    type: String,
    default: '',
  },
  sendRenderedContent: {
    type: Boolean,
    default: false,
  },
  requestContactInfoOnly: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['onSend', 'cancel']);
const show = defineModel('show', { type: Boolean, default: false });

const { t } = useI18n();

const selectedWaTemplate = ref(null);

const sendLabel = computed(() => {
  const name = firstName(props.contactName);
  return name
    ? t('WHATSAPP_TEMPLATES.PARSER.SEND_TO_LABEL', { name })
    : t('WHATSAPP_TEMPLATES.PARSER.SEND_MESSAGE_LABEL');
});

const pickTemplate = template => {
  selectedWaTemplate.value = template;
};
const resetTemplate = () => pickTemplate(null);
const onSendMessage = payload => {
  emit('onSend', payload);
  resetTemplate();
};

watch(() => [props.inboxId, props.requestContactInfoOnly], resetTemplate);

defineExpose({ selectedWaTemplate, pickTemplate });
</script>

<template>
  <woot-modal
    v-model:show="show"
    :on-close="() => emit('cancel')"
    size="!w-[60rem] max-w-[calc(100vw-1.5rem)] !overflow-hidden"
  >
    <div
      class="flex flex-col h-[min(44rem,calc(100dvh-3rem))] bg-n-surface-1 text-n-slate-12"
    >
      <header class="px-5 py-4 border-b border-n-weak ltr:pr-14 rtl:pl-14">
        <h2 class="mb-0 text-base font-medium truncate text-n-slate-12">
          {{
            contactName
              ? t('WHATSAPP_TEMPLATES.MODAL.TITLE_WITH_CONTACT', {
                  name: contactName,
                })
              : t('WHATSAPP_TEMPLATES.MODAL.TITLE')
          }}
        </h2>
      </header>

      <!-- Small screens show one side at a time. -->
      <div class="flex flex-1 min-h-0">
        <TemplatesList
          class="w-full md:w-[22.5rem] md:flex md:border-e border-n-weak shrink-0"
          :class="{ hidden: selectedWaTemplate }"
          :inbox-id="inboxId"
          :request-contact-info-only="requestContactInfoOnly"
          :selected="selectedWaTemplate"
          @select="pickTemplate"
        />
        <section
          class="flex-col flex-1 min-w-0 min-h-0 md:flex"
          :class="selectedWaTemplate ? 'flex' : 'hidden'"
        >
          <WhatsAppTemplateParser
            v-if="selectedWaTemplate"
            class="flex-1"
            :template="selectedWaTemplate"
            :contact-name="contactName"
            :send-rendered-content="sendRenderedContent"
            @send-message="onSendMessage"
            @reset-template="resetTemplate"
          >
            <template
              #actions="{
                sendMessage,
                resetTemplate: backToList,
                missingCount,
                disabled,
              }"
            >
              <footer
                class="flex items-center gap-3 px-5 py-3 border-t border-n-weak"
              >
                <Button
                  type="button"
                  slate
                  faded
                  icon="i-lucide-arrow-left"
                  class="md:!hidden shrink-0"
                  :aria-label="t('WHATSAPP_TEMPLATES.PARSER.GO_BACK_LABEL')"
                  @click="backToList"
                />
                <p
                  class="flex-1 min-w-0 mb-0 text-sm text-n-slate-11"
                  aria-live="polite"
                >
                  {{
                    missingCount
                      ? t(
                          'WHATSAPP_TEMPLATES.PARSER.MISSING',
                          { count: missingCount },
                          missingCount
                        )
                      : t('WHATSAPP_TEMPLATES.PARSER.READY')
                  }}
                </p>
                <Button
                  type="button"
                  icon="i-lucide-send"
                  class="max-w-[60%]"
                  :label="sendLabel"
                  :disabled="disabled"
                  @click="sendMessage"
                />
              </footer>
            </template>
          </WhatsAppTemplateParser>
          <div
            v-else
            class="flex flex-col items-center justify-center flex-1 gap-3 px-10 text-center text-n-slate-11"
          >
            <Icon icon="i-lucide-message-square-text" class="size-8" />
            <p class="max-w-64 mb-0 text-sm text-balance">
              {{ t('WHATSAPP_TEMPLATES.MODAL.EMPTY') }}
            </p>
          </div>
        </section>
      </div>
    </div>
  </woot-modal>
</template>
