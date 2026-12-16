<script setup>
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import {
  checkFileSizeLimit,
  resolveMaximumFileUploadSize,
} from 'shared/helpers/FileHelper';
import {
  imageMarkup,
  toHtmlArticle,
  videoMarkup,
} from 'dashboard/helper/articleHtml';

import Button from 'dashboard/components-next/button/Button.vue';
import TabBar from 'dashboard/components-next/tabbar/TabBar.vue';
import VideoEmbedInput from 'dashboard/components/widgets/WootWriter/VideoEmbedInput.vue';
import ArticleHtmlPage from './ArticleHtmlPage.vue';

const props = defineProps({
  modelValue: { type: String, default: '' },
  title: { type: String, default: '' },
  uploadsBlockedMessage: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue', 'leave']);

const { t } = useI18n();
const route = useRoute();
const store = useStore();
const globalConfig = useMapGetter('globalConfig/get');

const html = ref(props.modelValue);
const isCodeOpen = ref(false);
const isVideoInputOpen = ref(false);
const uploads = ref(0);
const pageRef = useTemplateRef('pageRef');
const codeRef = useTemplateRef('codeRef');
const imageRef = useTemplateRef('imageRef');
const fileRef = useTemplateRef('fileRef');
// Where the next image or video goes in the code; the end of the page until it is clicked.
const caret = ref(null);

const maximumUploadSize = computed(() =>
  resolveMaximumFileUploadSize(globalConfig.value?.maximumFileUploadSize)
);
const tabs = computed(() => [
  { value: false, label: t('HELP_CENTER.ARTICLE_EDITOR.HTML.PAGE') },
  { value: true, label: t('HELP_CENTER.ARTICLE_EDITOR.HTML.CODE') },
]);

const update = value => {
  html.value = value;
  emit('update:modelValue', toHtmlArticle(value));
};

const rememberCaret = () => {
  caret.value = codeRef.value?.selectionStart ?? null;
};

const insert = async markup => {
  if (pageRef.value) {
    pageRef.value.insert(markup);
    return;
  }
  const { value } = html;
  const bodyEnd = value.toLowerCase().lastIndexOf('</body>');
  const at = caret.value ?? (bodyEnd < 0 ? value.length : bodyEnd);
  update(`${value.slice(0, at)}${markup}\n${value.slice(at)}`);
  caret.value = caret.value === null ? null : at + markup.length + 1;
  await nextTick();
  codeRef.value?.focus();
  codeRef.value?.setSelectionRange(caret.value ?? at, caret.value ?? at);
};

const upload = async (file, toMarkup) => {
  if (props.uploadsBlockedMessage) {
    useAlert(props.uploadsBlockedMessage);
    return;
  }
  if (!checkFileSizeLimit(file, maximumUploadSize.value)) {
    useAlert(
      t('HELP_CENTER.ARTICLE_EDITOR.IMAGE_UPLOAD.ERROR_ATTACHMENT_FILE_SIZE', {
        size: maximumUploadSize.value,
      })
    );
    return;
  }
  uploads.value += 1;
  try {
    const url = await store.dispatch('articles/attachImage', {
      portalSlug: route.params.portalSlug,
      file,
    });
    await insert(toMarkup(url));
  } catch {
    useAlert(t('HELP_CENTER.ARTICLE_EDITOR.IMAGE_UPLOAD.UPLOAD_FAILED'));
  } finally {
    uploads.value -= 1;
  }
};

const MARKUP_BY_TYPE = {
  'image/png': imageMarkup,
  'image/jpeg': imageMarkup,
  'image/gif': imageMarkup,
  'image/webp': imageMarkup,
  'video/mp4': videoMarkup,
};
// One at a time, so they land in the order they were picked.
const uploadAll = files =>
  files.reduce(
    (previous, file) =>
      previous.then(() => {
        const toMarkup = MARKUP_BY_TYPE[file.type];
        if (toMarkup) return upload(file, toMarkup);
        return useAlert(
          t('HELP_CENTER.ARTICLE_EDITOR.IMAGE_UPLOAD.ERROR_UNSUPPORTED_TYPE')
        );
      }),
    Promise.resolve()
  );
const onImage = event => {
  const files = [...event.target.files];
  event.target.value = '';
  uploadAll(files);
};
const onVideoFile = file => {
  isVideoInputOpen.value = false;
  uploadAll([file]);
};
const onVideoLink = url => {
  isVideoInputOpen.value = false;
  insert(videoMarkup(url));
};

const onImport = async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  caret.value = null;
  update(await file.text());
  isCodeOpen.value = false;
};

defineExpose({ hasPendingUploads: () => uploads.value > 0 });
</script>

<template>
  <div class="flex flex-col gap-3 pb-6 ps-4">
    <div class="relative flex flex-wrap items-center gap-2">
      <TabBar
        :tabs="tabs"
        :initial-active-tab="isCodeOpen ? 1 : 0"
        @tab-changed="isCodeOpen = $event.value"
      />
      <Button
        type="button"
        sm
        slate
        faded
        icon="i-lucide-image"
        :label="t('HELP_CENTER.ARTICLE_EDITOR.TOOLBAR.IMAGE')"
        :is-loading="uploads > 0"
        @click="imageRef.click()"
      />
      <Button
        type="button"
        sm
        slate
        faded
        icon="i-lucide-video"
        :label="t('HELP_CENTER.ARTICLE_EDITOR.TOOLBAR.VIDEO')"
        @click="isVideoInputOpen = !isVideoInputOpen"
      />
      <Button
        type="button"
        sm
        slate
        faded
        icon="i-lucide-file-up"
        :label="t('HELP_CENTER.ARTICLE_EDITOR.HTML.IMPORT')"
        @click="fileRef.click()"
      />
      <Button
        type="button"
        sm
        slate
        ghost
        class="ms-auto"
        icon="i-lucide-pencil-line"
        :label="t('HELP_CENTER.ARTICLE_EDITOR.HTML.LEAVE')"
        @click="emit('leave')"
      />
      <VideoEmbedInput
        v-if="isVideoInputOpen"
        :position="{ top: 44, left: 0 }"
        :max-upload-size="maximumUploadSize"
        @submit="onVideoLink"
        @upload="onVideoFile"
        @cancel="isVideoInputOpen = false"
      />
      <input
        ref="imageRef"
        type="file"
        accept="image/png, image/jpeg, image/gif, image/webp"
        multiple
        hidden
        @change="onImage"
      />
      <input
        ref="fileRef"
        type="file"
        accept=".html,.htm,text/html"
        hidden
        @change="onImport"
      />
    </div>
    <textarea
      v-if="isCodeOpen"
      ref="codeRef"
      :value="html"
      spellcheck="false"
      :aria-label="t('HELP_CENTER.ARTICLE_EDITOR.HTML.CODE')"
      class="reset-base w-full h-[calc(100dvh-20rem)] min-h-80 p-4 m-0 font-mono text-[0.8125rem] leading-5 border-0 rounded-xl resize-y bg-n-alpha-black2 text-n-slate-12 outline outline-1 -outline-offset-1 outline-n-weak focus:outline-n-brand"
      @input="update($event.target.value)"
      @keyup="rememberCaret"
      @click="rememberCaret"
    />
    <ArticleHtmlPage
      v-else
      ref="pageRef"
      editable
      :content="html"
      :title="title"
      class="!h-[calc(100dvh-20rem)]"
      @edit="update"
      @files="uploadAll"
    />
    <p class="mb-0 text-xs text-n-slate-11">
      {{ t('HELP_CENTER.ARTICLE_EDITOR.HTML.HINT') }}
    </p>
  </div>
</template>
