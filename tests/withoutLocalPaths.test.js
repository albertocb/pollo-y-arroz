const test = require('node:test');
const assert = require('node:assert/strict');
const { hideLocalPaths } = require('../plugins/withoutLocalPaths.js');

test('the native code of the app is compiled without the paths of the computer', () => {
  const gradle = hideLocalPaths("android {\n    defaultConfig {\n        applicationId 'x'\n    }\n}\n");
  assert.match(gradle, /defaultConfig \{\n\s*externalNativeBuild \{ cmake \{ cppFlags "-ffile-prefix-map=\$\{System\.getProperty\('user\.home'\)\}=\." \} \}.*\n\s*applicationId 'x'/);
  assert.equal(hideLocalPaths(gradle), gradle);
  assert.throws(() => hideLocalPaths('android {}'), /defaultConfig/);
});
