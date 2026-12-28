const { withProjectBuildGradle } = require('expo/config-plugins');

/**
 * Windows only: the native libraries sit deep inside node_modules/.pnpm, past the 260 characters old tools allow.
 * The ninja that comes with CMake 3.22 (the Android default) then loops with "manifest still dirty after 100 tries".
 * The one that comes with 3.31 can handle long paths. Android Studio installs it on demand (SDK Manager → CMake).
 */
const CMAKE = '3.31.6';
const BLOCK = `
// @generated windows-long-paths
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  subprojects { sub ->
    ['com.android.library', 'com.android.application'].each { id ->
      sub.plugins.withId(id) { sub.android.externalNativeBuild.cmake.version = '${CMAKE}' }
    }
  }
}
`;

module.exports = (config) =>
  withProjectBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('@generated windows-long-paths')) c.modResults.contents = c.modResults.contents.replace('apply plugin: "expo-root-project"', `${BLOCK}\napply plugin: "expo-root-project"`);
    return c;
  });
