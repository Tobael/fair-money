/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  documentation: [
    'index',
    {
      type: 'category', label: 'Using Fair Money', collapsed: false,
      items: [
        'flows/01-group-creation',
        'flows/02-invitation-join',
        'flows/03-adding-expense',
        'flows/04-synchronization',
        'design/10-key-management-ux',
        'design/11-multi-device-sync',
        'identity-export-recovery',
      ],
    },
    {
      type: 'category', label: 'Architecture & protocol', collapsed: false,
      items: [
        'design/00-overview',
        'design/01-architecture',
        'design/02-data-models',
        'protocol/v2/README',
        'design/04-ledger-validation',
        'design/05-sync-protocol',
        'design/06-relay-server',
      ],
    },
    {
      type: 'category', label: 'Security',
      items: [
        'design/03-crypto-flows',
        'design/07-threat-model',
        'design/15-cryptographic-agility',
        'reviews/2026-11-25-multi-device-sync',
      ],
    },
    {
      type: 'category', label: 'Self-hosting & operations',
      items: [
        'relay-self-hosting',
        'traefik-security',
        'design/12-scalability',
      ],
    },
    {
      type: 'category', label: 'Development & roadmap',
      items: [
        'development',
        'design/09-libraries',
        'design/13-testing-strategy',
        'manual-web-test-plan',
        'manual-web-test-results',
        'design/08-roadmap',
        'design/14-product-rearchitecture-plan',
      ],
    },
    'changelog',
  ],
};

module.exports = sidebars;
