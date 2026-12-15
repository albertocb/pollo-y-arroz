const test = require('node:test');
const assert = require('node:assert/strict');
const { addReleaseSigning } = require('../plugins/withReleaseSigning.js');

// The part of Expo's android/app/build.gradle template that the plugin edits.
const TEMPLATE = `
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
`;

test('release builds use this app key, debug builds keep the debug key', () => {
  const gradle = addReleaseSigning(TEMPLATE);
  assert.match(gradle, /if \(project\.hasProperty\('POLLOYARROZ_UPLOAD_STORE_FILE'\)\) \{\s*release \{/);
  assert.match(gradle, /release \{\s*signingConfig signingConfigs\.findByName\('release'\)/);
  assert.match(gradle, /debug \{\s*signingConfig signingConfigs\.debug/);
});

test('applying the plugin twice changes nothing more', () => {
  const once = addReleaseSigning(TEMPLATE);
  assert.equal(addReleaseSigning(once), once);
});
