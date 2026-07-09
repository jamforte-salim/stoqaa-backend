import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  apiSidebar: [
    'intro',
    'getting-started',
    'authentication',
    {
      type: 'category',
      label: 'Roles',
      items: [
        'roles/admin',
        'roles/store-owner',
        'roles/manager',
        'roles/cashier',
        'roles/inventory-manager',
        'roles/accountant',
      ],
    },
    'stores-and-staff',
    'upload',
    'errors',
  ],
};

export default sidebars;
