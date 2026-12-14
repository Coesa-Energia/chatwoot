import { shallowMount } from '@vue/test-utils';
import ContactInfo from '../ContactInfo.vue';
import ContactInfoRow from '../ContactInfoRow.vue';
import ContactActionsMenu from '../ContactActionsMenu.vue';

const mountComponent = contact =>
  shallowMount(ContactInfo, {
    props: { contact: { id: 5, name: 'Maria', ...contact } },
    global: {
      mocks: {
        $route: { params: { accountId: 1 } },
        $store: {
          dispatch: vi.fn(),
          getters: { 'accounts/isFeatureEnabledonAccount': () => false },
        },
      },
    },
  });

describe('ContactInfo', () => {
  const rowValues = wrapper =>
    wrapper.findAllComponents(ContactInfoRow).map(row => row.props('value'));

  it('renders only the rows that have a value, phone first', () => {
    const wrapper = mountComponent({
      phone_number: '+5511999990000',
      email: 'maria@example.com',
    });

    expect(rowValues(wrapper)).toEqual(['+5511999990000', 'maria@example.com']);
  });

  it('renders no row for a contact without phone, e-mail or company', () => {
    expect(rowValues(mountComponent())).toEqual([]);
  });

  it('keeps the contact actions behind a single menu', () => {
    const wrapper = mountComponent();

    expect(wrapper.findAllComponents(ContactActionsMenu)).toHaveLength(1);
  });
});
