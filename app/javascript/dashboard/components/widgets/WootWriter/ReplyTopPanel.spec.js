import { flushPromises, mount } from '@vue/test-utils';
import ReplyTopPanel from './ReplyTopPanel.vue';
import { REPLY_EDITOR_MODES } from './constants';

// COESA: the tab row is gone; the panel draws the "Nota interna" button on a
// reply, the private-note line on a note and the character counter, and still
// owns the Alt+P / Alt+L shortcuts.
const NOTE_LINE = '[data-testid="editor-mode-note"]';
const OPEN_NOTE = '[data-testid="editor-mode-note-open"]';
const BACK_TO_REPLY = '[data-testid="editor-mode-reply"]';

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

  it('offers the private note button on a public reply', async () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.REPLY });

    expect(wrapper.find(NOTE_LINE).exists()).toBe(false);
    expect(wrapper.find(OPEN_NOTE).text()).toBe(
      'CONVERSATION.REPLYBOX.PRIVATE_NOTE'
    );

    await wrapper.find(OPEN_NOTE).trigger('click');

    expect(wrapper.emitted('setReplyMode')).toEqual([
      [REPLY_EDITOR_MODES.NOTE],
    ]);
  });

  it('locks the private note button while the panel is disabled', () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.REPLY, disabled: true });

    expect(wrapper.find(OPEN_NOTE).attributes('disabled')).toBeDefined();
  });

  it('marks an open private note and goes back to reply from its close button', async () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.NOTE });

    expect(wrapper.find(OPEN_NOTE).exists()).toBe(false);
    expect(wrapper.find(NOTE_LINE).text()).toBe(
      'CONVERSATION.REPLYBOX.PRIVATE_NOTE'
    );

    await wrapper.find(BACK_TO_REPLY).trigger('click');

    expect(wrapper.emitted('setReplyMode')).toEqual([
      [REPLY_EDITOR_MODES.REPLY],
    ]);
  });

  it('shows the note line with no way back when replies are restricted', () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.REPLY, isReplyRestricted: true });

    expect(wrapper.find(NOTE_LINE).exists()).toBe(true);
    expect(wrapper.find(BACK_TO_REPLY).exists()).toBe(false);
    expect(wrapper.find(OPEN_NOTE).exists()).toBe(false);
  });

  it('locks the close button while the panel is disabled', () => {
    mountPanel({ mode: REPLY_EDITOR_MODES.NOTE, disabled: true });

    expect(wrapper.find(BACK_TO_REPLY).attributes('disabled')).toBeDefined();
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
