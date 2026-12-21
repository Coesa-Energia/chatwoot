export const TIPO_TOKEN = 'coesa-guia-token';
export const TIPO_RENOVAR = 'coesa-guia-renovar';

export const montarMensagemToken = ({ token, expiraEm }) => ({
  type: TIPO_TOKEN,
  token,
  exp: expiraEm,
});

export const respostaDoToken = corpo => {
  if (!corpo || typeof corpo.token !== 'string' || !corpo.token) return null;
  if (!Number.isInteger(corpo.expires_at)) return null;
  return { token: corpo.token, expiraEm: corpo.expires_at };
};
