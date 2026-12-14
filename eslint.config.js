'use strict';
const js = require('@eslint/js');
const globals = require('globals');
const importX = require('eslint-plugin-import-x');
const json = require('@eslint/json').default;
const tseslint = require('typescript-eslint');

const RUNTIME = 'plugins/statusline-config/runtime';
const SOURCES = ['**/*.js', '**/*.ts', '**/*.tsx'];
const MOD_SOURCES = ['hooks', 'test', 'types'].map(
  (dir) => `plugins/statusline-config/${dir}/**/*.{ts,tsx}`,
);
const NODE_GLOBALS_ABSENT_IN_MOD = [
  'require',
  'module',
  'process',
  '__dirname',
  '__filename',
  'Buffer',
];

const noComments = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === 'Shebang') continue;
          context.report({
            loc: comment.loc,
            message: 'Comments are not allowed. See docs/RULES.md.',
          });
        }
      },
    };
  },
};

const local = { rules: { 'no-comments': noComments } };

const SHELL_SYNTAX = [
  {
    selector:
      'MemberExpression[object.name=/^(cp|childProcess|child_process)$/][property.name=/^(exec|execSync)$/]',
    message: 'Child processes run without a shell: use execFile or spawn.',
  },
  {
    selector:
      "VariableDeclarator[init.callee.name='require'][init.arguments.0.value=/child_process/] > ObjectPattern > Property[key.name=/^(exec|execSync)$/]",
    message: 'Child processes run without a shell: use execFile or spawn.',
  },
  {
    selector: "Property[key.name='shell'][value.value=true]",
    message: 'Child processes run without a shell.',
  },
];

const TYPOGRAPHY_CODES = [0x2014, 0x2018, 0x2019, 0x201c, 0x201d];
const TYPOGRAPHY = `[${TYPOGRAPHY_CODES.map((code) => String.fromCharCode(92) + 'u' + code.toString(16).padStart(4, '0')).join('')}]`;
const TYPOGRAPHY_MESSAGE =
  'Use plain punctuation and straight quotes: no em dashes or curly quotes.';
const PROSE_SYNTAX = [
  'Literal[value=/%s/]',
  'TemplateElement[value.raw=/%s/]',
  'JSXText[value=/%s/]',
].map((template) => ({
  selector: template.replaceAll('%s', TYPOGRAPHY),
  message: TYPOGRAPHY_MESSAGE,
}));

const JSON_PARSE_SYNTAX = {
  selector: "CallExpression[callee.object.name='JSON'][callee.property.name='parse']",
  message: 'JSON.parse belongs in a boundary file (see eslint.config.js BOUNDARY_FILES).',
};

const STATE_MESSAGE =
  'Files the runtime writes go through lib/state-files.js (temp state) or slot.js (the project slot file).';
const STATE_SYNTAX = [
  {
    selector: "MemberExpression[object.name='os'][property.name='tmpdir']",
    message: STATE_MESSAGE,
  },
  {
    selector:
      "MemberExpression[object.name='fs'][property.name=/^(write|append|rename|unlink|rm|mkdir|copyFile|cp|utimes|truncate|symlink|link)/]",
    message: STATE_MESSAGE,
  },
];

const STATE_OWNERS = [`${RUNTIME}/lib/state-files.js`, `${RUNTIME}/slot.js`];

const BOUNDARY_FILES = [
  `${RUNTIME}/statusline.js`,
  `${RUNTIME}/context-monitor.js`,
  `${RUNTIME}/lib/cache-stats.js`,
  `${RUNTIME}/lib/config.js`,
  `${RUNTIME}/lib/modules/account.js`,
  `${RUNTIME}/lib/modules/slot.js`,
  `${RUNTIME}/slot.js`,
];

const HOOK_BOUNDARY_FILES = [
  'plugins/statusline-config/hooks/configurator/model.ts',
  'plugins/statusline-config/hooks/configurator/slots.ts',
  'plugins/statusline-config/hooks/installer/install.ts',
];

const RUNTIME_ZONES = [
  {
    target: `./${RUNTIME}/lib`,
    from: [`./${RUNTIME}/statusline.js`, `./${RUNTIME}/context-monitor.js`],
    message: 'lib/* must not require the entry points.',
  },
  {
    target: `./${RUNTIME}/lib/modules`,
    from: [`./${RUNTIME}/lib/render.js`, `./${RUNTIME}/lib/modules`],
    message: 'Modules are leaves: no render.js and no other modules.',
  },
];

module.exports = [
  { linterOptions: { noInlineConfig: true } },
  {
    ignores: [
      'node_modules/',
      'docs/assets/',
      'tools/render-assets/fonts/',
      '.agents/',
      '.claude/',
      '.harness/',
      '.worktrees/',
      'plugins/statusline-config/.claude-plugin/types/',
      'plugins/statusline-config/tsconfig.json',
      'package-lock.json',
    ],
  },
  {
    files: ['**/*.json'],
    plugins: { json },
    language: 'json/json',
    ...json.configs.recommended,
  },
  {
    ...js.configs.recommended,
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs', ecmaVersion: 2022, globals: globals.node },
    rules: { ...js.configs.recommended.rules, 'no-control-regex': 'off' },
  },
  {
    files: SOURCES,
    plugins: { local },
    rules: {
      'local/no-comments': 'error',
      'no-restricted-syntax': ['error', ...PROSE_SYNTAX],
    },
  },
  {
    files: [`${RUNTIME}/**/*.js`],
    plugins: { 'import-x': importX },
    rules: {
      'import-x/no-restricted-paths': ['error', { zones: RUNTIME_ZONES }],
      'import-x/no-extraneous-dependencies': [
        'error',
        { devDependencies: false, optionalDependencies: false, peerDependencies: false },
      ],
      'import-x/no-unresolved': ['error', { commonjs: true }],
      'no-restricted-syntax': [
        'error',
        ...SHELL_SYNTAX,
        ...PROSE_SYNTAX,
        JSON_PARSE_SYNTAX,
        ...STATE_SYNTAX,
      ],
    },
  },
  {
    files: BOUNDARY_FILES,
    rules: { 'no-restricted-syntax': ['error', ...SHELL_SYNTAX, ...PROSE_SYNTAX, ...STATE_SYNTAX] },
  },
  {
    files: STATE_OWNERS,
    rules: { 'no-restricted-syntax': ['error', ...SHELL_SYNTAX, ...PROSE_SYNTAX] },
  },
  {
    files: ['tools/**/*.js', '.github/scripts/*.js'],
    rules: { 'no-restricted-syntax': ['error', ...SHELL_SYNTAX, ...PROSE_SYNTAX] },
  },
  {
    files: [`${RUNTIME}/**/*.js`],
    ignores: [`${RUNTIME}/lib/theme.js`, `${RUNTIME}/lib/catalog.js`],
    rules: {
      'no-magic-numbers': [
        'error',
        {
          ignore: [0, 1, -1, 2, 10, 100],
          enforceConst: true,
          ignoreArrayIndexes: true,
          ignoreDefaultValues: false,
        },
      ],
    },
  },
  {
    files: ['plugins/statusline-config/hooks/**/*.{ts,tsx}'],
    ignores: HOOK_BOUNDARY_FILES,
    rules: { 'no-restricted-syntax': ['error', ...PROSE_SYNTAX, JSON_PARSE_SYNTAX] },
  },
  {
    files: HOOK_BOUNDARY_FILES,
    rules: { 'no-restricted-syntax': ['error', ...PROSE_SYNTAX] },
  },
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: MOD_SOURCES })),
  {
    files: MOD_SOURCES,
    languageOptions: { sourceType: 'module' },
    rules: {
      'no-restricted-globals': [
        'error',
        ...NODE_GLOBALS_ABSENT_IN_MOD.map((name) => ({
          name,
          message: 'The mod has no Node; use the $ capabilities.',
        })),
      ],
    },
  },
];
