// Só para o CoesaGuiaPanel: rodar da raiz do repo com vue, @vue/test-utils,
// vitest, jsdom, @vueuse/core e @vitejs/plugin-vue instalados.
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    include: ['app/javascript/dashboard/components/widgets/conversation/CoesaGuiaPanel.spec.mjs'],
  },
});
