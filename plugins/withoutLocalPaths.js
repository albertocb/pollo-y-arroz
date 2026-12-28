const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * The APK is public, and the C++ compiler writes in it the path of the source files, which
 * starts with the user's folder on the computer that built it. This changes that folder for a
 * dot. scripts/release.sh does not publish an APK that still has it.
 */
const FLAG = `cppFlags "-ffile-prefix-map=\${System.getProperty('user.home')}=."`;

function hideLocalPaths(gradle) {
  if (gradle.includes(FLAG)) return gradle;
  const defaultConfig = /defaultConfig\s*\{\n/;
  if (!defaultConfig.test(gradle)) throw new Error('withoutLocalPaths: app/build.gradle has no defaultConfig block.');
  return gradle.replace(defaultConfig, (start) => `${start}        externalNativeBuild { cmake { ${FLAG} } } // plugins/withoutLocalPaths.js\n`);
}

module.exports = (config) =>
  withAppBuildGradle(config, (gradleConfig) => {
    gradleConfig.modResults.contents = hideLocalPaths(gradleConfig.modResults.contents);
    return gradleConfig;
  });

module.exports.hideLocalPaths = hideLocalPaths;
