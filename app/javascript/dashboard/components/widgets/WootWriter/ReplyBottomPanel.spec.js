import { shallowMount } from '@vue/test-utils';
import { createStore } from 'vuex';
import { useCaptain } from 'dashboard/composables/useCaptain';
import ReplyBottomPanel from './ReplyBottomPanel.vue';

// COESA: specs for the "+" menu that took over the top panel actions.
vi.mock('dashboard/composables/useCaptain', async () => {
  const { ref } = await import('vue');
  const captainTasksEnabled = ref(false);
  return { useCaptain: () => ({ captainTasksEnabled }) };
});

vi.mock('activestorage', () => ({ start: vi.fn() }));

// Hands the click-outside handler to the spec, jsdom has no layout to click on.
let clickOutside = null;
vi.mock('@vueuse/components', () => ({
  vOnClickOutside: {
    mounted: (el, binding) => {
      clickOutside = binding.value;
    },
  },
}));

const DropdownMenuStub = {
  props: { menuItems: { type: Array, default: () => [] } },
  emits: ['action'],
  template: `
    <div data-more-menu>
      <button
        v-for="item in menuItems"
        :key="item.action"
        :data-action="item.action"
        :disabled="item.disabled"
        @click="$emit('action', item)"
      >
        {{ item.label }}
      </button>
    </div>
  `,
};

const CopilotMenuBarStub = {
  name: 'CopilotMenuBar',
  props: {
    hasContent: { type: Boolean, default: false },
    conversationId: { type: Number, default: null },
  },
  emits: ['executeCopilotAction'],
  template: '<div data-copilot-menu />',
};

const mountPanel = (props = {}) => {
  const store = createStore({
    getters: {
      getCurrentAccountId: () => 1,
      getUISettings: () => ({}),
      'accounts/isFeatureEnabledonAccount': () => () => false,
      'integrations/getUIFlags': () => ({ isFetching: false }),
    },
  });

  return shallowMount(ReplyBottomPanel, {
    props: {
      conversationId: 1,
      portalSlug: '',
      inbox: { channel_type: 'Channel::Whatsapp' },
      ...props,
    },
    global: {
      plugins: [store],
      mocks: { $t: key => key },
      stubs: {
        DropdownMenu: DropdownMenuStub,
        CopilotMenuBar: CopilotMenuBarStub,
        FluentIcon: true,
      },
    },
  });
};

const moreButton = wrapper =>
  wrapper.find('[data-testid="reply-more-options"]');
const entry = (wrapper, action) => wrapper.find(`[data-action="${action}"]`);
const entries = wrapper =>
  wrapper.findAll('[data-action]').map(node => node.attributes('data-action'));

const openMenu = async wrapper => {
  await moreButton(wrapper).trigger('click');
};

describe('ReplyBottomPanel "+" menu', () => {
  beforeEach(() => {
    useCaptain().captainTasksEnabled.value = false;
    clickOutside = null;
  });

  it('stays closed until the button is clicked', async () => {
    const wrapper = mountPanel();
    expect(wrapper.find('[data-more-menu]').exists()).toBe(false);

    await openMenu(wrapper);
    expect(wrapper.find('[data-more-menu]').exists()).toBe(true);

    await openMenu(wrapper);
    expect(wrapper.find('[data-more-menu]').exists()).toBe(false);
  });

  it('offers the canned responses on a reply, not the private note', async () => {
    const wrapper = mountPanel();
    await openMenu(wrapper);

    expect(entries(wrapper)).toEqual(['canned_responses']);
    expect(entry(wrapper, 'canned_responses').text()).toBe(
      'CONVERSATION.QUICK_ACTIONS.CANNED_RESPONSES'
    );
  });

  it('adds the AI and the expand entries when Captain tasks are on', async () => {
    useCaptain().captainTasksEnabled.value = true;
    const wrapper = mountPanel();
    await openMenu(wrapper);

    expect(entries(wrapper)).toEqual([
      'canned_responses',
      'copilot',
      'expand_editor',
    ]);
  });

  it('opens the canned responses', async () => {
    const wrapper = mountPanel();
    await openMenu(wrapper);

    await entry(wrapper, 'canned_responses').trigger('click');

    expect(wrapper.emitted('openCannedResponses')).toHaveLength(1);
  });

  it('expands the editor', async () => {
    useCaptain().captainTasksEnabled.value = true;
    const wrapper = mountPanel();
    await openMenu(wrapper);

    await entry(wrapper, 'expand_editor').trigger('click');

    expect(wrapper.emitted('toggleEditorSize')).toHaveLength(1);
  });

  it('opens the AI menu and relays its action with the editor content', async () => {
    useCaptain().captainTasksEnabled.value = true;
    const wrapper = mountPanel({ message: 'Hello', hasContent: true });
    await openMenu(wrapper);

    await entry(wrapper, 'copilot').trigger('click');

    const copilotMenu = wrapper.findComponent(CopilotMenuBarStub);
    expect(wrapper.find('[data-more-menu]').exists()).toBe(false);
    expect(copilotMenu.props()).toEqual({
      hasContent: true,
      conversationId: 1,
    });

    await copilotMenu.vm.$emit('executeCopilotAction', 'improve');

    expect(wrapper.emitted('executeCopilotAction')).toEqual([
      ['improve', 'Hello'],
    ]);
    expect(wrapper.findComponent(CopilotMenuBarStub).exists()).toBe(false);
  });

  it('locks the AI entry while audio is recorded', async () => {
    useCaptain().captainTasksEnabled.value = true;
    const wrapper = mountPanel({
      showAudioRecorder: true,
      isRecordingAudio: true,
    });
    await openMenu(wrapper);

    expect(entry(wrapper, 'copilot').attributes('disabled')).toBeDefined();
    expect(
      entry(wrapper, 'expand_editor').attributes('disabled')
    ).toBeUndefined();
  });

  it('keeps only the AI entries when the messaging window is closed', async () => {
    useCaptain().captainTasksEnabled.value = true;
    const wrapper = mountPanel({ isEditorDisabled: true });
    await openMenu(wrapper);

    expect(entries(wrapper)).toEqual(['copilot', 'expand_editor']);
    expect(entry(wrapper, 'copilot').attributes('disabled')).toBeDefined();
  });

  it('drops the canned entry on a private note', async () => {
    useCaptain().captainTasksEnabled.value = true;
    const wrapper = mountPanel({ isNote: true, isOnPrivateNote: true });
    await openMenu(wrapper);

    expect(entries(wrapper)).toEqual(['copilot', 'expand_editor']);
  });

  it('hides the button when the menu would be empty', () => {
    const wrapper = mountPanel({ isNote: true, isOnPrivateNote: true });

    expect(moreButton(wrapper).exists()).toBe(false);
  });

  it('closes on a click outside', async () => {
    const wrapper = mountPanel();
    await openMenu(wrapper);

    clickOutside();
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-more-menu]').exists()).toBe(false);
  });
});
