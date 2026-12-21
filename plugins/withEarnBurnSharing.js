const { withPlugins } = require('expo/config-plugins');
const contract = require('shared-health-contract/contract/contract.json');

/**
 * Lets EarnBurn read the daily totals (shared-health-contract). Test builds use
 * another package (com.albertocb.polloyarroz.dev), which the contract does not
 * know: they are built without the provider instead of failing.
 */
module.exports = (config) => {
    const known = Object.values(contract.apps).some((app) => app.package === config.android?.package);
    return known ? withPlugins(config, ['shared-health-contract']) : config;
};
