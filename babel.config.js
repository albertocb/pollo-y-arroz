module.exports = function (api) {
    api.cache(true);
    return {
        presets: [
            ['babel-preset-expo', {
                // The React Compiler (on in app.json) is for the app's code. Jest turns it on
                // too (jest.config.js), so tests run the app as built, but test files and
                // libraries stay as written.
                'react-compiler': { sources: (filename) => !/[\\/](__tests__|__mocks__|node_modules)[\\/]/.test(filename) },
            }],
        ],
        plugins: [
            ['inline-import', { extensions: ['.sql'] }]
        ]
    };
};
