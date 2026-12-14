import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = [
  {ignores: ['.next/**', 'out/**', 'test-results/**', 'playwright-report/**', 'next-env.d.ts', 'public/**', 'world/geo/**']},
  ...nextVitals,
  ...nextTs,
  {rules: {'@typescript-eslint/no-unused-vars': ['error', {argsIgnorePattern: '^_', varsIgnorePattern: '^_'}]}},
];

export default eslintConfig;
