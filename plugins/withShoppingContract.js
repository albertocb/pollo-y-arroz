const { withPlugins } = require('expo/config-plugins');
const contract = require('shared-compra-contract/contract/contract.json');

/**
 * Lets the app read the food bought with the user's receipts app
 * (shared-compra-contract). Test builds use another package, which the
 * contract does not know: they are built without it instead of failing.
 */
module.exports = (config) => {
    const known = Object.values(contract.apps).some((app) => app.package === config.android?.package);
    return known ? withPlugins(config, ['shared-compra-contract']) : config;
};
