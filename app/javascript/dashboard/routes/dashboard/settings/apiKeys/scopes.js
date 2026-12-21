// Permissões de uma chave de API. Uma permissão é "área:nível" e "*" é acesso total; escrever inclui ler,
// por isso a tela guarda um nível só por área.
export const FULL_ACCESS = '*';
// O que quase toda integração precisa para se localizar: nomes de pessoas, times e etiquetas.
export const DEFAULT_LEVELS = { workspace: 'read' };

export const scopesFromLevels = (levels, fullAccess = false) =>
  fullAccess
    ? [FULL_ACCESS]
    : Object.entries(levels)
        .filter(([, level]) => level)
        .map(([area, level]) => `${area}:${level}`);

// "conversations:write" -> { area: 'conversations', level: 'write' }
export const parseScope = scope => {
  const [area, level] = scope.split(':');
  return { area, level };
};
