/* global axios */

import ApiClient from './ApiClient';

class Agents extends ApiClient {
  constructor() {
    super('agents', { accountScoped: true });
  }

  bulkInvite({ emails }) {
    return axios.post(`${this.url}/bulk_create`, {
      emails,
    });
  }

  // Coesa: "Ver como" (Super Admin) — link de uso único para entrar como o agente.
  impersonationLink(id) {
    return axios.post(`${this.url}/${id}/impersonation_link`);
  }
}

export default new Agents();
