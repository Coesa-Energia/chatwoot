import { createI18n } from 'vue-i18n';
import ptBR from './pt_BR/agentBots.json';

// "@" solto quebra o compilador do vue-i18n e trava o modal do robô
describe('AGENT_BOTS.FORM.MENTIONABLE', () => {
  it('compila com o @', () => {
    const i18n = createI18n({
      legacy: false,
      locale: 'pt_BR',
      messages: { pt_BR: ptBR },
    });
    expect(i18n.global.t('AGENT_BOTS.FORM.MENTIONABLE.LABEL')).toBe(
      'Pode ser marcado com @'
    );
    expect(i18n.global.t('AGENT_BOTS.FORM.MENTIONABLE.HELP')).toContain(
      'lista do @ '
    );
  });
});
