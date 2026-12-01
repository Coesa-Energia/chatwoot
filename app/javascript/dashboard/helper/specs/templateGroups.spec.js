import {
  isTemplateInGroup,
  filterByTemplateAccess,
  canSendTemplatesWith,
} from '../templateGroups';

const templates = [
  { name: 'cobranca_vencido' },
  { name: 'coesa_energia_boleto_v1' },
  { name: 'vendas_inicio' },
  { name: 'data_aniversario' },
];
const cobranca = {
  id: 1,
  name: 'Cobrança',
  name_prefixes: ['cobranca_'],
  template_names: ['coesa_energia_boleto_v1'],
};

describe('templateGroups', () => {
  it('matches by exact name or name prefix', () => {
    expect(isTemplateInGroup(cobranca, 'cobranca_hoje')).toBe(true);
    expect(isTemplateInGroup(cobranca, 'coesa_energia_boleto_v1')).toBe(true);
    expect(isTemplateInGroup(cobranca, 'vendas_inicio')).toBe(false);
  });

  it('keeps every template when access is not restricted', () => {
    expect(filterByTemplateAccess(templates, { restricted: false })).toBe(
      templates
    );
    expect(filterByTemplateAccess(templates, undefined)).toBe(templates);
  });

  it('keeps only the templates of the user groups when restricted', () => {
    const result = filterByTemplateAccess(templates, {
      restricted: true,
      groups: [cobranca],
    });
    expect(result.map(t => t.name)).toEqual([
      'cobranca_vencido',
      'coesa_energia_boleto_v1',
    ]);
    expect(
      filterByTemplateAccess(templates, { restricted: true, groups: [] })
    ).toEqual([]);
  });

  it('requires template_send only from custom roles', () => {
    expect(canSendTemplatesWith(['agent'])).toBe(true);
    expect(canSendTemplatesWith(['custom_role'])).toBe(false);
    expect(canSendTemplatesWith(['custom_role', 'template_send'])).toBe(true);
  });
});
