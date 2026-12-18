<script setup>
import { ref, useTemplateRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  articleLinkTarget,
  htmlArticleDocument,
  htmlFromDocument,
} from 'dashboard/helper/articleHtml';

const props = defineProps({
  content: { type: String, default: '' },
  title: { type: String, default: '' },
  editable: { type: Boolean, default: false },
});

const emit = defineEmits(['edit', 'files']);

const router = useRouter();
const frameRef = useTemplateRef('frameRef');
const page = ref(htmlArticleDocument(props.content));
let lastEdit = null;

// What was typed here is already on the screen; loading it again would lose the cursor.
watch(
  () => props.content,
  content => {
    if (content !== lastEdit) page.value = htmlArticleDocument(content);
  }
);

const emitEdit = () => {
  lastEdit = htmlFromDocument(frameRef.value.contentDocument);
  emit('edit', lastEdit);
};

// Links would open inside the frame: the ones to a section scroll to it, the ones to the dashboard (another
// guide) open in this tab, and the others get their own tab.
const onClick = event => {
  const link = event.target.closest?.('a[href]');
  if (!link) return;
  event.preventDefault();
  const target = articleLinkTarget(link.getAttribute('href'));
  if (target?.type === 'section') {
    frameRef.value?.contentDocument
      .getElementById(target.id)
      ?.scrollIntoView({ behavior: 'smooth' });
  } else if (target?.type === 'app') {
    router.push(target.path);
  } else if (target?.type === 'external') {
    window.open(target.href, '_blank', 'noopener');
  }
};

const insert = markup => {
  const doc = frameRef.value.contentDocument;
  const selection = doc.getSelection();
  const range = selection.rangeCount
    ? selection.getRangeAt(0)
    : doc.createRange();
  if (!selection.rangeCount) range.selectNodeContents(doc.body);
  range.collapse(false);
  const fragment = range.createContextualFragment(markup);
  const added = fragment.lastElementChild;
  range.insertNode(fragment);
  range.setStartAfter(added);
  selection.removeAllRanges();
  selection.addRange(range);
  // Not scrollIntoView, which would also scroll the dashboard around the frame.
  const { top } = added.getBoundingClientRect();
  doc.defaultView.scrollBy(0, top - doc.defaultView.innerHeight / 3);
  emitEdit();
};

// A pasted print or a dropped file is uploaded; left to the browser it would exist only on this screen.
const onFiles = event => {
  const files = [...(event.clipboardData || event.dataTransfer).files];
  if (!files.length) return;
  event.preventDefault();
  if (event.type === 'drop') {
    const doc = frameRef.value.contentDocument;
    const spot = doc.caretPositionFromPoint?.(event.clientX, event.clientY);
    if (spot) doc.getSelection().collapse(spot.offsetNode, spot.offset);
  }
  emit('files', files);
};

const onLoad = () => {
  const doc = frameRef.value?.contentDocument;
  if (!doc) return;
  if (!props.editable) {
    doc.addEventListener('click', onClick);
    return;
  }
  doc.designMode = 'on';
  doc.execCommand('defaultParagraphSeparator', false, 'p');
  doc.addEventListener('input', emitEdit);
  doc.addEventListener('paste', onFiles);
  doc.addEventListener('drop', onFiles);
};

defineExpose({ insert });
</script>

<template>
  <iframe
    ref="frameRef"
    :srcdoc="page"
    :title="title"
    allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
    allowfullscreen
    class="block w-full h-[calc(100dvh-10rem)] min-h-80 bg-white border-0 rounded-xl outline outline-1 -outline-offset-1 outline-n-weak"
    @load="onLoad"
  />
</template>
