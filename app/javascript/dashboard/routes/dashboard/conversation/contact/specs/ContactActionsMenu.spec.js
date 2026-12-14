import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import ContactActionsMenu from '../ContactActionsMenu.vue';

const canMergeOrDelete = ref(true);

vi.mock('dashboard/composables/usePolicy', () => ({
  usePolicy: () => ({ checkPermissions: () => canMergeOrDelete.value }),
}));

vi.mock('dashboard/composables/store', () => ({
  useMapGetter: key =>
    key === 'contacts/getUIFlags' ? ref({}) : ref({ id: 13 }),
}));

vi.mock('dashboard/composables/useKeyboardEvents', () => ({
  useKeyboardEvents: vi.fn(),
}));

// The real ones own a popover or a dialog; here only their trigger matters.
const TriggerHost = { template: '<div><slot name="trigger" /></div>' };
const ContactDeleteModal = {
  emits: ['deleted'],
  template: '<div><slot name="trigger" /></div>',
};

const mountComponent = () =>
  mount(ContactActionsMenu, {
    props: {
      contact: { id: 5, name: 'Maria', phone_number: '+5511999990000' },
    },
    global: {
      stubs: {
        OpenConversationMenu: TriggerHost,
        ContactMergeModal: TriggerHost,
        ContactDeleteModal,
        VoiceCallButton: true,
        ViewAllConversations: true,
      },
    },
  });

describe('ContactActionsMenu', () => {
  const toggle = wrapper =>
    wrapper.find('[data-testid="contact-actions-toggle"]');
  const menu = wrapper => wrapper.find('[data-testid="contact-actions-menu"]');
  const itemLabels = wrapper =>
    menu(wrapper)
      .findAll('button')
      .map(button => button.attributes('label'));

  beforeEach(() => {
    canMergeOrDelete.value = true;
  });

  it('stays closed until the toggle is clicked', async () => {
    const wrapper = mountComponent();

    expect(menu(wrapper).classes()).toContain('invisible');
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('false');

    await toggle(wrapper).trigger('click');

    expect(menu(wrapper).classes()).not.toContain('invisible');
    expect(toggle(wrapper).attributes('aria-expanded')).toBe('true');
  });

  it('lists the actions with text and marks delete as destructive', () => {
    const wrapper = mountComponent();

    expect(itemLabels(wrapper)).toEqual([
      'CONTACTS_LAYOUT.OPEN_CONVERSATION.BUTTON',
      'EDIT_CONTACT.BUTTON_LABEL',
      'CONTACT_PANEL.MERGE_CONTACT',
      'DELETE_CONTACT.BUTTON_LABEL',
    ]);
    expect(
      wrapper.find('[data-testid="contact-action-delete"]').attributes()
    ).toHaveProperty('ruby');
  });

  it('leaves merge and delete out without the permission', () => {
    canMergeOrDelete.value = false;

    expect(itemLabels(mountComponent())).toEqual([
      'CONTACTS_LAYOUT.OPEN_CONVERSATION.BUTTON',
      'EDIT_CONTACT.BUTTON_LABEL',
    ]);
  });

  it('closes once an action is chosen and asks for the edit form', async () => {
    const wrapper = mountComponent();
    await toggle(wrapper).trigger('click');
    await wrapper.find('[data-testid="contact-action-edit"]').trigger('click');

    expect(wrapper.emitted('edit')).toHaveLength(1);
    expect(menu(wrapper).classes()).toContain('invisible');
  });

  it('passes the deletion on to the panel', () => {
    const wrapper = mountComponent();
    wrapper.findComponent(ContactDeleteModal).vm.$emit('deleted');

    expect(wrapper.emitted('deleted')).toHaveLength(1);
  });
});
