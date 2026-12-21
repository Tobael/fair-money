// @ts-check

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'Fair Money',
  tagline: 'Documentation for the offline-first expense tracker',
  url: 'https://tobael.github.io',
  baseUrl: '/split-ledger/',
  organizationName: 'Tobael',
  projectName: 'split-ledger',
  favicon: 'img/logo.svg',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  markdown: {
    format: 'detect',
    mermaid: true,
    hooks: { onBrokenMarkdownLinks: 'throw' },
  },
  i18n: { defaultLocale: 'en', locales: ['en', 'de'] },
  presets: [
    ['classic', {
      docs: {
        path: '../docs',
        routeBasePath: '/',
        numberPrefixParser: false,
        sidebarPath: './sidebars.js',
        editUrl: ({ locale, docPath }) => {
          const source = locale === 'en' ? 'docs' : `website/i18n/${locale}/docusaurus-plugin-content-docs/current`;
          return `https://github.com/Tobael/split-ledger/edit/main/${source}/${docPath}`;
        },
      },
      blog: false,
      pages: false,
      theme: { customCss: './src/css/custom.css' },
    }],
  ],
  themes: [
    '@docusaurus/theme-mermaid',
    ['@easyops-cn/docusaurus-search-local', {
      hashed: true,
      indexBlog: false,
      language: ['en', 'de'],
      docsDir: '../docs',
      docsRouteBasePath: '/',
      highlightSearchTermsOnTargetPage: true,
    }],
  ],
  themeConfig: {
    docs: { sidebar: { autoCollapseCategories: true, hideable: true } },
    navbar: {
      title: 'Fair Money',
      logo: { alt: 'Fair Money', src: 'img/logo.svg' },
      items: [
        { to: '/', label: 'Guide', position: 'left', exact: true },
        { to: '/design/00-overview', label: 'Architecture', position: 'left' },
        { to: '/relay-self-hosting', label: 'Self-host', position: 'left' },
        { to: '/changelog', label: 'Changelog', position: 'left' },
        { type: 'localeDropdown', position: 'right' },
        { href: 'https://money.betz.coffee', label: 'Open app', position: 'right' },
        { href: 'https://github.com/Tobael/split-ledger', label: 'GitHub', position: 'right' },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Documentation',
          items: [
            { label: 'Getting started', to: '/' },
            { label: 'Protocol specification', to: '/protocol/v2/' },
            { label: 'Changelog', to: '/changelog/' },
          ],
        },
        {
          title: 'Project',
          items: [
            { label: 'Source repository', href: 'https://github.com/Tobael/split-ledger' },
            { label: 'Web application', href: 'https://money.betz.coffee' },
          ],
        },
      ],
      copyright: 'Fair Money documentation',
    },
    colorMode: { respectPrefersColorScheme: true },
  },
};

module.exports = config;
