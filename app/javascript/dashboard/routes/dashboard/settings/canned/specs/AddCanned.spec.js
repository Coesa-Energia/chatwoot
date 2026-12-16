import { shallowMount } from '@vue/test-utils';
import { createStore } from 'vuex';
import AddCanned from '../AddCanned.vue';

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/composables/useAdmin', () => ({
  useAdmin: () => ({ isAdmin: false }),
}));

const createWith = async myTeams => {
  const createCannedResponse = vi.fn();
  const store = createStore({
    getters: { 'teams/getMyTeams': () => myTeams },
    actions: { createCannedResponse },
  });
  const wrapper = shallowMount(AddCanned, {
    props: { responseContent: 'Oi' },
    global: { plugins: [store], mocks: { $t: key => key } },
  });
  await wrapper.vm.addCannedResponse();
  return createCannedResponse.mock.calls[0][1];
};

describe('AddCanned', () => {
  it('starts in the team of the creator', async () => {
    expect((await createWith([{ id: 7, name: 'vendas' }])).team_id).toBe(7);
  });

  it('is visible to everyone when the creator has no team', async () => {
    expect((await createWith([])).team_id).toBeNull();
  });
});
