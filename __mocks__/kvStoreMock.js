// The phone's key-value store, kept in memory for tests.
const items = new Map();
module.exports = {
    __esModule: true,
    default: {
        getItemSync: (key) => (items.has(key) ? items.get(key) : null),
        setItemSync: (key, value) => void items.set(key, value),
        removeItemSync: (key) => items.delete(key),
    },
};
