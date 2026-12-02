/* global axios */
import ApiClient from './ApiClient';

// Grupos de templates do WhatsApp (Configurações > Templates > Grupos).
class TemplateGroupsAPI extends ApiClient {
  constructor() {
    super('template_groups', { accountScoped: true });
  }

  setEnforcement(enabled) {
    return axios.patch(`${this.url}/enforcement`, { enabled });
  }
}

export default new TemplateGroupsAPI();
