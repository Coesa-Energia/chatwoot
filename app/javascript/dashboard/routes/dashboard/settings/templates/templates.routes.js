import { frontendURL } from '../../../../helper/URLHelper';

import SettingsWrapper from '../SettingsWrapper.vue';
import Index from './Index.vue';
import TemplateGroups from './TemplateGroups.vue';

export default {
  routes: [
    {
      path: frontendURL('accounts/:accountId/settings/templates'),
      component: SettingsWrapper,
      children: [
        {
          path: '',
          name: 'settings_templates',
          component: Index,
          meta: {
            permissions: ['administrator'],
          },
        },
        {
          path: 'groups',
          name: 'settings_template_groups',
          component: TemplateGroups,
          meta: {
            permissions: ['administrator'],
          },
        },
      ],
    },
  ],
};
