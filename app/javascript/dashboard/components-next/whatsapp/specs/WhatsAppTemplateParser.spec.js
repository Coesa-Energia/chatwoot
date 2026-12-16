import { shallowMount } from '@vue/test-utils';
import { nextTick } from 'vue';

import WhatsAppTemplateParser from '../WhatsAppTemplateParser.vue';

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: key => key }),
}));

const template = {
  name: 'token_values',
  category: 'UTILITY',
  language: 'en',
  parameter_format: 'POSITIONAL',
  components: [
    {
      type: 'BODY',
      text: '{{1}} / {{2}}',
      example: {
        body_text: [['First', 'Second']],
      },
    },
  ],
};

describe('WhatsAppTemplateParser', () => {
  let wrapper;

  beforeEach(async () => {
    wrapper = shallowMount(WhatsAppTemplateParser, {
      props: { template },
      global: {
        mocks: {
          $t: key => key,
        },
      },
    });

    wrapper.vm.processedParams.body['1'] = '{{2}}';
    wrapper.vm.processedParams.body['2'] = 'Bob';
    await nextTick();
  });

  it('sends the original template body instead of the rendered preview', () => {
    expect(wrapper.vm.renderedTemplate).toBe('{{2}} / Bob');

    wrapper.vm.sendMessage();

    expect(wrapper.emitted('sendMessage')[0][0]).toMatchObject({
      message: '{{1}} / {{2}}',
      pendingMessageContent: '{{2}} / Bob',
      templateParams: {
        content_mode: 'raw_template',
        processed_params: {
          body: {
            1: '{{2}}',
            2: 'Bob',
          },
        },
      },
    });
  });

  it('fills the greeting with the first name of the contact', async () => {
    wrapper = shallowMount(WhatsAppTemplateParser, {
      props: {
        contactName: 'MARIA DA SILVA',
        template: {
          ...template,
          components: [{ type: 'BODY', text: 'Olá, {{1}}! Vence em {{2}}.' }],
        },
      },
    });
    await nextTick();

    expect(wrapper.vm.processedParams.body).toEqual({ 1: 'Maria', 2: '' });
    expect(wrapper.vm.missingCount).toBe(1);
    expect(wrapper.vm.isFormInvalid).toBe(true);
  });

  it('does not send while the only blank, in a button link, is empty', async () => {
    wrapper = shallowMount(WhatsAppTemplateParser, {
      props: {
        template: {
          ...template,
          components: [
            { type: 'BODY', text: 'Seu boleto' },
            {
              type: 'BUTTONS',
              buttons: [
                { type: 'URL', text: 'Abrir', url: 'https://x.test/{{1}}' },
              ],
            },
          ],
        },
      },
    });
    await nextTick();

    wrapper.vm.sendMessage();
    expect(wrapper.emitted('sendMessage')).toBeUndefined();

    wrapper.vm.processedParams.buttons[0].parameter = 'abc';
    await nextTick();
    wrapper.vm.sendMessage();
    expect(wrapper.emitted('sendMessage')).toHaveLength(1);
  });

  it('sends rendered content when requested for an API inbox template', async () => {
    await wrapper.setProps({ sendRenderedContent: true });

    wrapper.vm.sendMessage();

    expect(wrapper.emitted('sendMessage')[0][0]).toMatchObject({
      message: '{{2}} / Bob',
      pendingMessageContent: '{{2}} / Bob',
      templateParams: {
        content_mode: 'rendered',
      },
    });
  });
});
