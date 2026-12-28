const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Release builds are signed with the key named by OTD_KEYSTORE, KEYSTORE_PASSWORD, KEY_ALIAS and KEY_PASSWORD.
 * Without them (tests, local builds) Expo's debug key is used, which the Play Store refuses.
 */
module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    const g = c.modResults;
    if (g.contents.includes('OTD_KEYSTORE')) return c;
    const block = /signingConfigs \{\n/;
    const use = /(release \{[^}]*?)signingConfig signingConfigs\.debug/;
    if (!block.test(g.contents) || !use.test(g.contents)) throw new Error('release-signing: android/app/build.gradle does not look as expected');
    g.contents = g.contents
      .replace(use, "$1signingConfig System.getenv('OTD_KEYSTORE') ? signingConfigs.release : signingConfigs.debug")
      .replace(block, `signingConfigs {
        release {
            if (System.getenv('OTD_KEYSTORE')) {
                storeFile file(System.getenv('OTD_KEYSTORE'))
                storePassword System.getenv('KEYSTORE_PASSWORD')
                keyAlias System.getenv('KEY_ALIAS')
                keyPassword System.getenv('KEY_PASSWORD')
            }
        }
`);
    return c;
  });
