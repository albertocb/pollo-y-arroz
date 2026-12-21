const preset = require('jest-expo/jest-preset');

// Metro runs the React Compiler on the app's code (app.json). jest-expo does not say it
// supports it, and without this the tests would run code different from the built app.
const JS = '\\.[jt]sx?$';
const [babelJest, babelOptions] = preset.transform[JS];

module.exports = {
    preset: 'jest-expo',
    transform: { [JS]: [babelJest, { ...babelOptions, caller: { ...babelOptions.caller, supportsReactCompiler: true } }] },
    testPathIgnorePatterns: ['/node_modules/', '/tests/', '/.tmp-test/'],
    testTimeout: 30_000,
    moduleNameMapper: {
        '^expo-sqlite/kv-store$': '<rootDir>/__mocks__/kvStoreMock.js',
        '\\.(png|jpg|jpeg|gif|webp|svg)$': '<rootDir>/__mocks__/fileMock.js',
    },
};
