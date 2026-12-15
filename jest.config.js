module.exports = {
    preset: 'jest-expo',
    testPathIgnorePatterns: ['/node_modules/', '/tests/', '/.tmp-test/'],
    testTimeout: 30_000,
    moduleNameMapper: {
        '\\.(png|jpg|jpeg|gif|webp|svg)$': '<rootDir>/__mocks__/fileMock.js',
    },
};
