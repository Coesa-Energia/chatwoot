<script setup>
import { computed } from 'vue';
import { articleSegments } from 'dashboard/helper/articleSegments';

const props = defineProps({
  title: { type: String, default: '' },
  content: { type: String, default: '' },
});

const segments = computed(() => articleSegments(props.content));
</script>

<template>
  <div class="flex flex-col gap-6 px-4 pb-10">
    <h1 class="text-[32px] leading-[48px] font-medium text-n-slate-12">
      {{ title }}
    </h1>
    <template v-for="(segment, index) in segments" :key="index">
      <video
        v-if="segment.type === 'video'"
        :src="segment.src"
        controls
        preload="metadata"
        class="w-full rounded-xl bg-n-slate-12"
      />
      <iframe
        v-else-if="segment.type === 'iframe'"
        :src="segment.src"
        :title="title"
        class="w-full border-0 aspect-video rounded-xl"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowfullscreen
      />
      <div
        v-else
        v-dompurify-html="segment.html"
        class="prose prose-sm max-w-none break-words text-n-slate-12"
      />
    </template>
  </div>
</template>
