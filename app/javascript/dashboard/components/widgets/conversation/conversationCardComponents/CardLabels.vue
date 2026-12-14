<script setup>
import { ref, computed, watch, onMounted, nextTick, useSlots } from 'vue';
import { useMapGetter } from 'dashboard/composables/store';

const props = defineProps({
  conversationLabels: {
    type: Array,
    required: true,
  },
  // COESA: the chat list row shows labels as small colour dots (title on hover) to stay at two lines.
  dots: {
    type: Boolean,
    default: false,
  },
});

const MAX_LABEL_DOTS = 3;

const slots = useSlots();
const accountLabels = useMapGetter('labels/getLabels');

const activeLabels = computed(() => {
  return accountLabels.value.filter(({ title }) =>
    props.conversationLabels.includes(title)
  );
});

const dotLabels = computed(() => activeLabels.value.slice(0, MAX_LABEL_DOTS));
const hiddenDotLabels = computed(() =>
  activeLabels.value.slice(MAX_LABEL_DOTS)
);
const hiddenDotLabelTitles = computed(() =>
  hiddenDotLabels.value.map(label => label.title).join(', ')
);

const showAllLabels = ref(false);
const showExpandLabelButton = ref(false);
const labelPosition = ref(-1);
const labelContainer = ref(null);

const computeVisibleLabelPosition = () => {
  const beforeSlot = slots.before ? 100 : 0;
  if (!labelContainer.value) {
    return;
  }

  const labels = Array.from(labelContainer.value.querySelectorAll('.label'));
  let labelOffset = 0;
  showExpandLabelButton.value = false;
  labels.forEach((label, index) => {
    labelOffset += label.offsetWidth + 8;

    if (labelOffset < labelContainer.value.clientWidth - beforeSlot) {
      labelPosition.value = index;
    } else {
      showExpandLabelButton.value = labels.length > 1;
    }
  });
};

watch(activeLabels, () => {
  nextTick(() => computeVisibleLabelPosition());
});

onMounted(() => {
  computeVisibleLabelPosition();
});

const onShowLabels = e => {
  e.stopPropagation();
  showAllLabels.value = !showAllLabels.value;
  nextTick(() => computeVisibleLabelPosition());
};
</script>

<template>
  <div
    v-if="dots"
    class="flex items-center flex-shrink-0 gap-1 empty:hidden"
    data-testid="label-dots"
  >
    <slot name="before" />
    <span
      v-for="label in dotLabels"
      :key="label.id"
      v-tooltip.top="label.title"
      role="img"
      :aria-label="label.title"
      class="flex-shrink-0 rounded-full size-2"
      :style="{ backgroundColor: label.color }"
      data-testid="label-dot"
    />
    <span
      v-if="hiddenDotLabels.length"
      v-tooltip.top="hiddenDotLabelTitles"
      class="text-xs leading-4 text-n-slate-11 tabular-nums"
      data-testid="label-dots-more"
    >
      {{ $t('CHAT_LIST.LABELS_OVERFLOW', { count: hiddenDotLabels.length }) }}
    </span>
  </div>
  <div v-else ref="labelContainer" v-resize="computeVisibleLabelPosition">
    <div
      v-if="activeLabels.length || $slots.before"
      class="flex items-end flex-shrink min-w-0 gap-y-1"
      :class="{ 'h-auto overflow-visible flex-row flex-wrap': showAllLabels }"
    >
      <slot name="before" />
      <woot-label
        v-for="(label, index) in activeLabels"
        :key="label ? label.id : index"
        :title="label.title"
        :description="label.description"
        :color="label.color"
        variant="smooth"
        class="!mb-0 max-w-[calc(100%-0.5rem)]"
        small
        :class="{
          'invisible absolute': !showAllLabels && index > labelPosition,
        }"
      />
      <button
        v-if="showExpandLabelButton"
        :title="
          showAllLabels
            ? $t('CONVERSATION.CARD.HIDE_LABELS')
            : $t('CONVERSATION.CARD.SHOW_LABELS')
        "
        class="h-5 py-0 px-1 flex-shrink-0 mr-6 ml-0 rtl:ml-6 rtl:mr-0 rtl:rotate-180 text-n-slate-11 border-n-strong dark:border-n-strong"
        @click="onShowLabels"
      >
        <fluent-icon
          :icon="showAllLabels ? 'chevron-left' : 'chevron-right'"
          size="12"
        />
      </button>
    </div>
  </div>
</template>
