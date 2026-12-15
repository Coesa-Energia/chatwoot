import { flushPromises, mount } from '@vue/test-utils';
import ReplyTopPanel from './ReplyTopPanel.vue';
import { REPLY_EDITOR_MODES } from './constants';

// COESA: the tab row is gone; the panel draws one "Nota interna" button that
// turns the private note on and off, the character counter, and still owns
// the Alt+P / Alt+L shortcuts.
const TOGGLE = '[data-testid="editor-mode-note-toggle"]';

let wrapper = null;

const mountPanel = (props = {}) => {
  wrapper = mount(ReplyTopPanel, {
    props,
    global: { mocks: { $t: key => key }, stubs: { Icon: true } },
  });
  return wrapper;
};

const press = init =>
  document.dispatchEvent(
    new KeyboardEvent('keydown', { altKey: true, ...init })
  );

describe('ReplyTopPanel', () => {
  beforeEach(() => {
    window.cw_keyboard_layout = 'QWERTY';
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  it('turns the private note on from the button on a public reply', async () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.REPLY });

    const toggle = wrapper.find(TOGGLE);
    expect(toggle.text()).toBe('CONVERSATION.REPLYBOX.PRIVATE_NOTE');
    expect(toggle.attributes('aria-pressed')).toBe('false');

    await toggle.trigger('click');

    expect(wrapper.emitted('setReplyMode')).toEqual([
      [REPLY_EDITOR_MODES.NOTE],
    ]);
  });

  it('turns the private note off from the same button', async () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.NOTE });

    const toggle = wrapper.find(TOGGLE);
    expect(toggle.attributes('aria-pressed')).toBe('true');

    await toggle.trigger('click');

    expect(wrapper.emitted('setReplyMode')).toEqual([
      [REPLY_EDITOR_MODES.REPLY],
    ]);
  });

  it('locks the button while the panel is disabled', () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.NOTE, disabled: true });

    expect(wrapper.find(TOGGLE).attributes('disabled')).toBeDefined();
  });

  it('keeps the note on with no way back when replies are restricted', () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.REPLY, isReplyRestricted: true });

    const toggle = wrapper.find(TOGGLE);
    expect(toggle.attributes('aria-pressed')).toBe('true');
    expect(toggle.attributes('disabled')).toBeDefined();
  });

  it('keeps the character counter on a public reply', () => {
    mountPanel({
      isMessageLengthReachingThreshold: true,
      charactersRemaining: 10,
    });

    expect(wrapper.text()).toContain('10 characters remaining');
  });

  it('keeps the shortcuts that switch between reply and private note', async () => {
    mountPanel();
    await flushPromises();

    press({ key: 'p', code: 'KeyP' });
    press({ key: 'l', code: 'KeyL' });

    expect(wrapper.emitted('setReplyMode')).toEqual([
      [REPLY_EDITOR_MODES.NOTE],
      [REPLY_EDITOR_MODES.REPLY],
    ]);
  });

  it('ignores the reply shortcut when replies are restricted', async () => {
    mountPanel({ isReplyRestricted: true });
    await flushPromises();

    press({ key: 'l', code: 'KeyL' });

    expect(wrapper.emitted('setReplyMode')).toBeUndefined();
  });
});
