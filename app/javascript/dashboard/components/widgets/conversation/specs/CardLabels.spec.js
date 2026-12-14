import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import CardLabels from '../conversationCardComponents/CardLabels.vue';

const accountLabels = [
  { id: 1, title: 'lead', color: '#ff0000' },
  { id: 2, title: 'proposta', color: '#00ff00' },
  { id: 3, title: 'contrato', color: '#0000ff' },
  { id: 4, title: 'indicacao', color: '#ffff00' },
  { id: 5, title: 'retorno', color: '#00ffff' },
];

const mountLabels = props =>
  mount(CardLabels, {
    props,
    global: {
      plugins: [
        createStore({ getters: { 'labels/getLabels': () => accountLabels } }),
      ],
      stubs: { 'woot-label': true, 'fluent-icon': true },
      directives: { resize: {} },
      mocks: { $t: (key, { count } = {}) => `${key}:${count}` },
    },
  });

// COESA: the two-line chat list row shows labels as colour dots instead of chips.
describe('CardLabels as dots', () => {
  it('renders one coloured dot per label, named after the label', () => {
    const wrapper = mountLabels({
      conversationLabels: ['lead', 'proposta'],
      dots: true,
    });
    const dots = wrapper.findAll('[data-testid="label-dot"]');

    expect(dots).toHaveLength(2);
    expect(dots[0].attributes('aria-label')).toBe('lead');
    expect(dots[0].element.style.backgroundColor).toBe('rgb(255, 0, 0)');
    expect(dots[1].attributes('aria-label')).toBe('proposta');
    expect(wrapper.find('[data-testid="label-dots-more"]').exists()).toBe(
      false
    );
  });

  it('stops at three dots and counts the rest', () => {
    const wrapper = mountLabels({
      conversationLabels: accountLabels.map(label => label.title),
      dots: true,
    });

    expect(wrapper.findAll('[data-testid="label-dot"]')).toHaveLength(3);
    expect(wrapper.find('[data-testid="label-dots-more"]').text()).toBe(
      'CHAT_LIST.LABELS_OVERFLOW:2'
    );
  });

  it('ignores labels that no longer exist in the account', () => {
    const wrapper = mountLabels({
      conversationLabels: ['apagada'],
      dots: true,
    });

    expect(wrapper.find('[data-testid="label-dot"]').exists()).toBe(false);
  });

  it('keeps the chips when dots are not asked for', () => {
    const wrapper = mountLabels({ conversationLabels: ['lead'] });

    expect(wrapper.find('[data-testid="label-dots"]').exists()).toBe(false);
    expect(wrapper.findAll('woot-label-stub')).toHaveLength(1);
  });
});
