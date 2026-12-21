/* global axios */
import ApiClient from './ApiClient';

class CoesaGuiaTokenAPI extends ApiClient {
  constructor() {
    super('coesa/guia_token', { accountScoped: true });
  }

  buscar(conversaId) {
    return axios.get(this.url, { params: { conversation_id: conversaId } });
  }
}

export default new CoesaGuiaTokenAPI();
