const config = require('./docusaurus.config.js');
module.exports = {
  ...config,
  url: `https://${process.env.DOCS_DOMAIN}`,
  baseUrl: '/',
};
