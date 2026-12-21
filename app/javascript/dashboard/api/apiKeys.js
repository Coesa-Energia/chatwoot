import ApiClient from './ApiClient';

// Chaves de API da conta, com permissões e validade (Configurações > Chaves de API).
class ApiKeysAPI extends ApiClient {
  constructor() {
    super('api_keys', { accountScoped: true });
  }
}

export default new ApiKeysAPI();
