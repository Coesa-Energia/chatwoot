import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { useAlert } from 'dashboard/composables';
import { createStore } from 'vuex';
import MoreActions from '../MoreActions.vue';

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: key => key,
  }),
}));

// vitest loads @vueuse/core with its own copy of Vue, so its refs would not re-render the menu.
vi.mock('@vueuse/core', () => ({
  useToggle: () => {
    const value = ref(false);
    const toggle = next => {
      value.value = typeof next === 'boolean' ? next : !value.value;
    };
    return [value, toggle];
  },
}));

vi.mock('dashboard/composables', () => ({
  useAlert: vi.fn(),
}));

// COESA: the fork's seller mode reads the current user/account; the specs switch it on by hand.
const sellerMode = vi.hoisted(() => ({ isOn: false }));
vi.mock('dashboard/composables/useSellerMode', () => ({
  useSellerMode: () => ({
    isSellerMode: ref(sellerMode.isOn),
    isSellerModeEnabledOnAccount: ref(sellerMode.isOn),
  }),
}));

// COESA: the menu is grouped, so the stub keeps one element per section.
const DropdownMenuStub = {
  props: { menuSections: { type: Array, default: () => [] } },
  emits: ['action'],
  template: `
    <div>
      <div v-for="(section, index) in menuSections" :key="index" data-section>
        <button
          v-for="item in section.items"
          :key="item.value"
          :data-action="item.action"
          :data-icon="item.icon"
          @click="$emit('action', item)"
        >
          {{ item.label }}
          <slot name="trailing-icon" :item="item" />
        </button>
      </div>
    </div>
  `,
};

const mountMoreActions = ({
  autoTranslate,
  setAutoTranslate = vi.fn(),
  dashboardApps,
}) => {
  const store = createStore({
    getters: {
      getSelectedChat: () => ({ id: 1, status: 'open', muted: false }),
      getAutoTranslate: () => ({
        enabled: true,
        language: 'Turkish',
        disabledInConversation: false,
        ...autoTranslate,
      }),
    },
    actions: { setConversationAutoTranslate: setAutoTranslate },
  });

  return mount(MoreActions, {
    props: { dashboardApps },
    global: {
      plugins: [store],
      mocks: { $t: key => key },
      directives: { onClickaway: {}, tooltip: {} },
      stubs: {
        ResolveAction: true,
        EmailTranscriptModal: true,
        ButtonV4: { template: '<button data-more />' },
        DropdownMenu: DropdownMenuStub,
      },
    },
  });
};

const openMenu = async wrapper => {
  await wrapper.find('[data-more]').trigger('click');
};

describe('MoreActions auto-translate switch', () => {
  beforeEach(() => {
    useAlert.mockClear();
  });

  it('offers to turn it off and names the language replies are sent in', async () => {
    const wrapper = mountMoreActions({});
    await openMenu(wrapper);

    const item = wrapper.find('[data-action="auto_translate"]');
    expect(item.text()).toBe(
      'CONVERSATION.HEADER.AUTO_TRANSLATE.TURN_OFF Turkish'
    );
  });

  it('turns it off for the conversation', async () => {
    const setAutoTranslate = vi.fn();
    const wrapper = mountMoreActions({ setAutoTranslate });
    await openMenu(wrapper);

    await wrapper.find('[data-action="auto_translate"]').trigger('click');
    await flushPromises();

    expect(setAutoTranslate).toHaveBeenCalledWith(expect.anything(), {
      conversationId: 1,
      disabled: true,
    });
    expect(useAlert).toHaveBeenCalledWith(
      'CONVERSATION.HEADER.AUTO_TRANSLATE.TURNED_OFF'
    );
  });

  it('turns it back on once it is off', async () => {
    const setAutoTranslate = vi.fn();
    const wrapper = mountMoreActions({
      autoTranslate: { disabledInConversation: true },
      setAutoTranslate,
    });
    await openMenu(wrapper);

    const item = wrapper.find('[data-action="auto_translate"]');
    expect(item.text()).toBe('CONVERSATION.HEADER.AUTO_TRANSLATE.TURN_ON');

    await item.trigger('click');
    await flushPromises();

    expect(setAutoTranslate).toHaveBeenCalledWith(expect.anything(), {
      conversationId: 1,
      disabled: false,
    });
    expect(useAlert).toHaveBeenCalledWith(
      'CONVERSATION.HEADER.AUTO_TRANSLATE.TURNED_ON'
    );
  });

  it('tells the agent when the change could not be saved', async () => {
    const wrapper = mountMoreActions({
      setAutoTranslate: vi.fn().mockRejectedValue(new Error('Failed')),
    });
    await openMenu(wrapper);

    await wrapper.find('[data-action="auto_translate"]').trigger('click');
    await flushPromises();

    expect(useAlert).toHaveBeenCalledWith(
      'CONVERSATION.HEADER.AUTO_TRANSLATE.UPDATE_FAILED'
    );
  });

  it('hides the switch while auto-translate is off for the account', async () => {
    const wrapper = mountMoreActions({ autoTranslate: { enabled: false } });
    await openMenu(wrapper);

    expect(wrapper.find('[data-action="auto_translate"]').exists()).toBe(false);
  });
});

// COESA: search and the Dashboard Apps left the header and the tab row for this menu.
describe('MoreActions grouped menu', () => {
  const dashboardApps = [
    { id: 7, title: 'Enviar Templates' },
    { id: 9, title: 'Formulário Cadastro' },
  ];

  const actionsBySection = wrapper =>
    wrapper
      .findAll('[data-section]')
      .map(section =>
        section.findAll('button').map(item => item.attributes('data-action'))
      );

  afterEach(() => {
    sellerMode.isOn = false;
  });

  it('lists conversation actions, then the apps, then the existing items', async () => {
    const wrapper = mountMoreActions({ dashboardApps });
    await openMenu(wrapper);

    expect(actionsBySection(wrapper)).toEqual([
      ['search'],
      ['open_dashboard_app', 'open_dashboard_app'],
      ['mute', 'send_transcript', 'auto_translate'],
    ]);
  });

  it('gives every item an icon and a text', async () => {
    const wrapper = mountMoreActions({ dashboardApps });
    await openMenu(wrapper);

    const items = wrapper.findAll('[data-section] button');
    items.forEach(item => {
      expect(item.attributes('data-icon')).toMatch(/^i-lucide-/);
      expect(item.text()).not.toBe('');
    });
    expect(items[1].text()).toBe('Enviar Templates');
    expect(items[2].text()).toBe('Formulário Cadastro');
  });

  it('leaves no empty group when the inbox has no app', async () => {
    const wrapper = mountMoreActions({});
    await openMenu(wrapper);

    expect(actionsBySection(wrapper)).toEqual([
      ['search'],
      ['mute', 'send_transcript', 'auto_translate'],
    ]);
  });

  it('asks for the search in the conversation and closes the menu', async () => {
    const wrapper = mountMoreActions({ dashboardApps });
    await openMenu(wrapper);

    await wrapper.find('[data-action="search"]').trigger('click');

    expect(wrapper.emitted('toggleSearch')).toHaveLength(1);
    expect(wrapper.find('[data-section]').exists()).toBe(false);
  });

  it('asks to open the chosen app', async () => {
    const wrapper = mountMoreActions({ dashboardApps });
    await openMenu(wrapper);

    await wrapper
      .findAll('[data-action="open_dashboard_app"]')[1]
      .trigger('click');

    expect(wrapper.emitted('openDashboardApp')).toEqual([[9]]);
  });

  it('keeps the transcript hidden from sellers, who still get search and apps', async () => {
    sellerMode.isOn = true;
    const wrapper = mountMoreActions({ dashboardApps });
    await openMenu(wrapper);

    expect(actionsBySection(wrapper)).toEqual([
      ['search'],
      ['open_dashboard_app', 'open_dashboard_app'],
      ['mute', 'auto_translate'],
    ]);
  });
});
