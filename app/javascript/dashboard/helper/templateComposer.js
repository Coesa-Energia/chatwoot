// Coesa: helpers of the "send template" screen (list on one side, the message to fill on the other).
const VARIABLE = /\{\{([^}]+)\}\}/g;
const GREETING =
  /(?:ol[aá]|oi|opa|prezad[oa]|car[oa]|bom dia|boa tarde|boa noite|hi|hey|hello|dear)[\s,!*_]*$/i;

// "christiane_marketing_17" -> "Christiane marketing 17"
export const templateTitle = (name = '') => {
  const text = name.replaceAll('_', ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

// Case, accents and underscores do not matter in a search.
export const searchable = (text = '') =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('_', ' ')
    .toLowerCase();

// The variables that stand for the customer's name: {{name}}, {{nome}} or one right after a greeting.
export const nameVariables = (text = '') => {
  const keys = [...text.matchAll(VARIABLE)]
    .filter(
      ({ 1: key, index }) =>
        /(^|_)(nome|name)(_|$)/i.test(key.trim()) ||
        GREETING.test(text.slice(0, index))
    )
    .map(match => match[1].trim());
  return [...new Set(keys)];
};

// First name to greet with; empty when the contact is only a phone number.
export const firstName = (contactName = '') => {
  const [name = ''] = contactName.trim().split(/\s+/);
  if (!/^\p{L}/u.test(name)) return '';
  return name.length > 1 && name === name.toUpperCase()
    ? name.charAt(0) + name.slice(1).toLowerCase()
    : name;
};

// Splits a message into plain text, *bold* text and the blanks to fill.
export const messageSegments = (text = '') =>
  text
    .split(/(\*[^*\n]+\*)/)
    .flatMap(chunk => {
      const bold = /^\*[^*\n]+\*$/.test(chunk);
      return (bold ? chunk.slice(1, -1) : chunk)
        .split(/(\{\{[^}]+\}\})/)
        .map(part => {
          const key = part.match(/^\{\{([^}]+)\}\}$/)?.[1].trim();
          return key ? { key, bold } : { text: part, bold };
        });
    })
    .filter(segment => segment.key || segment.text);

// One-line summary for the list, with "…" in place of the blanks.
export const messageSnippet = (text = '') =>
  messageSegments(text)
    .map(segment => segment.text ?? '…')
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
