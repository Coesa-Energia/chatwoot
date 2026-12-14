<script setup>
import ContactPanel from 'dashboard/routes/dashboard/conversation/ContactPanel.vue';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { useKeyboardEvents } from 'dashboard/composables/useKeyboardEvents';

defineProps({
  currentChat: {
    required: true,
    type: Object,
  },
});

const { updateUISettings } = useUISettings();

// O painel abre por cima da conversa (gaveta), não empurra o layout.
const closeContactPanel = () => {
  updateUISettings({
    is_contact_sidebar_open: false,
    is_copilot_panel_open: false,
  });
};

useKeyboardEvents({ Escape: { action: closeContactPanel } });
</script>

<template>
  <div class="absolute inset-0 z-40 flex justify-end" data-escape-owner>
    <div
      class="contact-drawer-backdrop absolute inset-0 bg-black/20 backdrop-blur-[2px]"
      @click="closeContactPanel"
    />
    <div
      class="contact-drawer relative bg-n-slate-1 h-full overflow-hidden flex flex-col w-full max-w-sm md:w-[22rem] ltr:border-l rtl:border-r border-n-weak shadow-xl"
    >
      <div class="flex flex-1 overflow-auto">
        <ContactPanel
          :conversation-id="currentChat.id"
          :inbox-id="currentChat.inbox_id"
        />
      </div>
    </div>
  </div>
</template>

<style>
/* Gaveta do contato: entra e sai pelo mesmo lado (Transition nos pais, nome
   "contact-drawer"). Transição CSS em vez de keyframes para poder inverter
   no meio do caminho se o vendedor clicar de novo. */
.contact-drawer-enter-active,
.contact-drawer-leave-active {
  transition: opacity 0.24s cubic-bezier(0.32, 0.72, 0, 1);
}
.contact-drawer-enter-active .contact-drawer,
.contact-drawer-leave-active .contact-drawer {
  transition: transform 0.32s cubic-bezier(0.32, 0.72, 0, 1);
}
.contact-drawer-leave-active,
.contact-drawer-leave-active .contact-drawer {
  transition-duration: 0.22s;
}
.contact-drawer-enter-from,
.contact-drawer-leave-to {
  opacity: 0;
}
.contact-drawer-enter-from .contact-drawer,
.contact-drawer-leave-to .contact-drawer {
  transform: translateX(100%);
}
[dir='rtl'] .contact-drawer-enter-from .contact-drawer,
[dir='rtl'] .contact-drawer-leave-to .contact-drawer {
  transform: translateX(-100%);
}
/* Menos movimento: só esmaece, sem deslizar. */
@media (prefers-reduced-motion: reduce) {
  .contact-drawer-enter-from .contact-drawer,
  .contact-drawer-leave-to .contact-drawer {
    transform: none;
  }
}
/* Menos transparência: fundo sem desfoque. */
@media (prefers-reduced-transparency: reduce) {
  .contact-drawer-backdrop {
    backdrop-filter: none;
  }
}
</style>
