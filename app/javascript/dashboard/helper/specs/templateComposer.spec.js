import {
  firstName,
  messageSegments,
  messageSnippet,
  nameVariables,
  searchable,
  templateTitle,
} from '../templateComposer';

describe('templateComposer', () => {
  it('makes technical names readable', () => {
    expect(templateTitle('christiane_marketing_17')).toBe(
      'Christiane marketing 17'
    );
  });

  it('ignores case, accents and underscores in the search', () => {
    expect(searchable('Cobrança_Vencida')).toBe('cobranca vencida');
  });

  it('finds the variables that stand for the customer name', () => {
    expect(nameVariables('Olá, {{1}}! Sua fatura de {{2}} chegou')).toEqual([
      '1',
    ]);
    expect(nameVariables('Olá *{{1}}*')).toEqual(['1']);
    expect(nameVariables('Pedido {{order}} de {{customer_name}}')).toEqual([
      'customer_name',
    ]);
    expect(nameVariables('Vence em {{1}}')).toEqual([]);
  });

  it('greets with the first name only when there is one', () => {
    expect(firstName('MARIA DA SILVA')).toBe('Maria');
    expect(firstName('Ângela Souza')).toBe('Ângela');
    expect(firstName('+55 31 99999-0000')).toBe('');
    expect(firstName('')).toBe('');
  });

  it('splits the message into text, bold and blanks', () => {
    expect(messageSegments('Oi {{1}}, *vence {{2}}*\nAté')).toEqual([
      { text: 'Oi ', bold: false },
      { key: '1', bold: false },
      { text: ', ', bold: false },
      { text: 'vence ', bold: true },
      { key: '2', bold: true },
      { text: '\nAté', bold: false },
    ]);
    expect(messageSnippet('Oi {{1}},\n\n*tudo bem*?')).toBe('Oi …, tudo bem?');
  });
});
