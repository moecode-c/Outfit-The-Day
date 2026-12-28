const { defineConfig } = require('eslint/config');
const globals = require('globals');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  { ignores: ['android/**', 'ios/**', 'dist/**', '.expo/**', 'coverage/**', 'expo-env.d.ts'] },
  { files: ['scripts/**', 'e2e/**', 'plugins/**'], languageOptions: { globals: globals.node } },
  { files: ['test/**'], languageOptions: { globals: { ...globals.node, ...globals.jest } }, rules: { '@typescript-eslint/no-require-imports': 'off' } },
  {
    rules: {
      // Shared values are written to on purpose; the React Compiler rules do not know Reanimated's.
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
