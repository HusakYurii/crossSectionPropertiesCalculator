import tseslint from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';
import boundaries from 'eslint-plugin-boundaries';
import importX from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';

// plan 02 import policy, enforced (decision 2026-11-26, review Q3). `regex` needs ESLint >= 9.4.
// Flat config REPLACES a rule's options when a later block matches the same file, so every block below that
// sets `no-restricted-imports` spreads these patterns in again.
const IMPORT_POLICY_PATTERNS = [
  { regex: '\\.ts$', message: 'no .ts suffix in imports (plan 02 policy)' },
  { regex: '^(\\.{1,2}/)*\\.\\./\\.\\./\\.\\./', message: 'no relative climb of 3+ levels (../../../); use an @/ import (plan 02 policy)' },
];

// package files never import their own package's index.ts (init-order cycles; the index is the app's door, not an internal one)
const PKG_INDEX_PATTERN = { regex: '^@packages-cs-calculator(/index(\\.ts)?)?$', message: 'package files must not import the package index.ts; import the module directly' };
const PKG_PATTERNS = [...IMPORT_POLICY_PATTERNS, PKG_INDEX_PATTERN];
const CS = 'src/packages/cs-calculator';
const DL = 'src/packages/diagram-loads';

export default [
  { ignores: ['dist/**', 'node_modules/**', 'public/**', 'plansTemp/**'] },

  // parsing only: no stylistic rules
  ...pluginVue.configs['flat/base'],
  { files: ['src/**/*.vue'], languageOptions: { parserOptions: { parser: tseslint.parser, extraFileExtensions: ['.vue'], sourceType: 'module' } } },
  { files: ['src/**/*.ts'], languageOptions: { parser: tseslint.parser, sourceType: 'module' } },
  // correctness rule; also gives fileNameUtils.ts' existing `eslint-disable-next-line no-control-regex` a real rule to disable
  { files: ['src/**/*.{ts,vue}'], rules: { 'no-control-regex': 'error' } },

  {
    files: ['src/**/*.{ts,vue}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': {
        typescript: { project: './tsconfig.app.json', extensions: ['.ts', '.d.ts', '.vue', '.js'] },
      },
      'boundaries/include': ['src/**/*'],
      // package tests are outside the layering (they import whatever they test)
      'boundaries/ignore': ['src/vite-env.d.ts', 'src/packages/*/tests/**'],
      'boundaries/elements': [
        { type: 'entry',       pattern: 'src/main.ts',                  mode: 'file' },
        { type: 'app',         pattern: 'src/app',                      mode: 'folder' },
        // cs-calculator package: today's internal layering (feature > store > solvers > shared-like folders)
        { type: 'cs-feature',  pattern: `${CS}/features/*`,             mode: 'folder', capture: ['featureName'] },
        { type: 'cs-store',    pattern: `${CS}/store`,                  mode: 'folder' },
        { type: 'cs-solvers',  pattern: `${CS}/solvers`,                mode: 'folder' },
        { type: 'cs-services', pattern: `${CS}/services`,                mode: 'folder' },
        { type: 'cs-shared',   pattern: [`${CS}/shapes`, `${CS}/canvas`, `${CS}/math`, `${CS}/types`, `${CS}/components`, `${CS}/assets`], mode: 'folder' },
        // files at the package root: index.ts (the public API), CsWorkspace.vue, bootReport.ts
        { type: 'cs-root',     pattern: `${CS}/*.{ts,vue}`,             mode: 'file' },
        // diagram-loads package: its files sit at the package root; it imports only shared (never cs-calculator)
        { type: 'dl-root',     pattern: `${DL}/*.{ts,vue}`,             mode: 'file' },
        { type: 'shared',      pattern: 'src/shared',                   mode: 'folder' },
      ],
    },
    rules: {
      // every source file must belong to a layer: this catches leftovers in legacy folders
      'boundaries/no-unknown-files': 'error',
      'boundaries/element-types': ['error', {
        default: 'disallow',
        rules: [
          { from: 'entry',      allow: ['app', 'cs-root', 'dl-root', 'shared'] },
          { from: 'app',        allow: ['app', 'cs-root', 'dl-root', 'shared'] }, // a package: only through its index.ts, see entry-point
          { from: 'cs-root',    allow: ['cs-root', 'cs-feature', 'cs-store', 'cs-services', 'cs-solvers', 'cs-shared', 'shared'] },
          { from: 'cs-feature', allow: ['cs-feature', 'cs-store', 'cs-services', 'cs-solvers', 'cs-shared', 'shared'] },
          { from: 'cs-store',   allow: ['cs-store', 'cs-services', 'cs-solvers', 'cs-shared', 'shared'] },
          { from: 'cs-services', allow: ['cs-services', 'shared'] },
          { from: 'cs-solvers', allow: ['cs-solvers', 'cs-shared', 'shared'] },
          { from: 'cs-shared',  allow: ['cs-shared', 'shared'] },
          { from: 'dl-root',    allow: ['dl-root', 'shared'] },
          { from: 'shared',     allow: ['shared'] },
        ],
      }],
      // cross-element imports must go through the public index; imports inside the same element are not checked
      'boundaries/entry-point': ['error', {
        default: 'allow',
        rules: [
          // boundaries 5: a rule holding both allow and disallow lets the disallow win, so they are two rules; the later one wins
          { target: ['cs-feature', 'cs-solvers', 'cs-root', 'dl-root'], disallow: ['**'] },
          { target: ['cs-feature', 'cs-solvers', 'cs-root', 'dl-root'], allow: ['index.ts'] },
        ],
      }],
      // plan 02 import policy for every file (re-spread in the per-layer blocks below)
      'no-restricted-imports': ['error', { patterns: IMPORT_POLICY_PATTERNS }],
    },
  },

  // solvers: framework-free, and only the package's types, shapes and math (no @/shared/*)
  {
    files: [`${CS}/solvers/**/*.ts`],
    rules: {
      'no-restricted-imports': ['error', {
        paths: ['vue', 'vue3-toastify'],
        patterns: [...PKG_PATTERNS,
          { group: ['@/shared', '@/shared/*'], message: 'solvers must not import @/shared (todo §7.1)' },
          {
            group: ['@packages-cs-calculator/*', '!@packages-cs-calculator/types', '!@packages-cs-calculator/types/*', '!@packages-cs-calculator/shapes', '!@packages-cs-calculator/shapes/*',
              '!@packages-cs-calculator/math', '!@packages-cs-calculator/math/*', '!@packages-cs-calculator/solvers', '!@packages-cs-calculator/solvers/*'],
            message: 'solvers may only import the package types, shapes and math (todo §7.1)',
          }],
      }],
    },
  },

  // sibling .types.ts rule (decision 9; 98 §4): type imports are always a separate `import type` declaration,
  // which verbatimModuleSyntax erases. An inline `import { type X }` would leave `import 'x'` behind (a runtime edge).
  // no-cycle then sees only runtime edges: it ignores `import type` (baseline: 0 runtime cycles).
  {
    files: ['src/**/*.{ts,vue}'],
    plugins: { '@typescript-eslint': tseslint.plugin, 'import-x': importX },
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver({ project: './tsconfig.app.json', extensions: ['.ts', '.d.ts', '.vue', '.js'] })],
      'import-x/extensions': ['.ts', '.vue'],
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'separate-type-imports' }],
      '@typescript-eslint/no-import-type-side-effects': 'error',
    },
  },

  // runtime cycles: import-x cannot parse `.vue` dependencies with the TS parser, so the rule runs on `.ts` files only
  // and `.vue` modules are not traversed (plan 21 step 4 fallback; baseline: 0 runtime cycles)
  {
    files: ['src/**/*.ts'],
    plugins: { 'import-x': importX },
    settings: { 'import-x/ignore': ['\\.vue$'] },
    rules: { 'import-x/no-cycle': ['error', { ignoreExternal: true }] },
  },

  // store: no toast (plan 20 hand-off)
  {
    files: [`${CS}/store/**/*.ts`],
    rules: { 'no-restricted-imports': ['error', { paths: ['vue3-toastify'], patterns: PKG_PATTERNS }] },
  },

  // engine files never import their own barrel (plan 13 hand-off: init-order cycles)
  // (`regex` in patterns needs ESLint >= 9.4, which the devDependencies pin)
  {
    files: [`${CS}/canvas/**/*.ts`],
    rules: { 'no-restricted-imports': ['error', { patterns: [...PKG_PATTERNS, { regex: '^@packages-cs-calculator/canvas$', message: 'inside canvas use relative imports, not the barrel' }] }] },
  },

  // every other package file: no import of the package's own index.ts (solvers, store and canvas have their own blocks above)
  {
    files: [`${CS}/**/*.{ts,vue}`],
    ignores: [`${CS}/solvers/**`, `${CS}/store/**`, `${CS}/canvas/**`, `${CS}/index.ts`],
    rules: { 'no-restricted-imports': ['error', { patterns: PKG_PATTERNS }] },
  },

  // diagram-loads: no import of its own index.ts, and never of cs-calculator (the element rules say it too; this also catches the alias)
  {
    files: [`${DL}/**/*.{ts,vue}`],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...IMPORT_POLICY_PATTERNS,
        { regex: '^@packages-diagram-loads(/index(\\.ts)?)?$', message: 'package files must not import the package index.ts; import the module directly' },
        { group: ['@packages-cs-calculator', '@packages-cs-calculator/*'], message: 'diagram-loads must not import cs-calculator' }] }],
    },
  },

  // custom-shape-modal-editor -> standard-shapes-modal-editor: TYPE-ONLY (plan 18, decision 2026-11-26, review Q5).
  // standard-shapes-modal-editor imports custom-shape-modal-editor at runtime; CustomShapeModalEditor only needs `import type { SectionFormExposeSource }`.
  // A value import here would create a runtime cycle, so it is an error; `import type` is allowed (erased by verbatimModuleSyntax).
  // Separate rule name (@typescript-eslint/…), so it does not replace the base `no-restricted-imports` policy above.
  {
    files: [`${CS}/features/custom-shape-modal-editor/**/*.{ts,vue}`],
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        patterns: [{ regex: '^(@packages-cs-calculator/features/|(\\.\\./)+)standard-shapes-modal-editor(/.*)?$', allowTypeImports: true,
          message: 'custom-shape-modal-editor may import standard-shapes-modal-editor only with `import type` (no runtime cycle)' }],
      }],
    },
  },
];
