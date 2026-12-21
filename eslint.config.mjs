// The rules a machine can hold of the standards, for every package and its tests. Written from
// the source repository’s own configuration at each copy, its comments left there. What predates
// a rule is listed in eslint-suppressions.json, a list that only shrinks. Prettier owns the
// layout; no rule here is about it.

import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';
const COGNITIVE_COMPLEXITY = 6;
const CYCLOMATIC_COMPLEXITY = 8;
const MAX_DEPTH = 3;
const MAX_PARAMS = {
  selector:
    "FunctionDeclaration[params.length>4], ArrowFunctionExpression[params.length>4], MethodDefinition[kind!='constructor'] > FunctionExpression[params.length>4]",
  message: 'More than four parameters: name them as one object, in the contract of the module.',
};
const NO_SPREAD = [
  {
    selector: 'SpreadElement',
    message:
      'No spread: write each field in the mapper or the builder that owns the shape (CLAUDE.md §3).',
  },
  {
    selector: 'JSXSpreadAttribute',
    message: 'No spread: pass each prop by its name (CLAUDE.md §3).',
  },
  {
    selector: 'ObjectPattern > RestElement, ArrayPattern > RestElement',
    message: 'No destructuring rest: name what is read (CLAUDE.md §3).',
  },
  {
    selector: "CallExpression[callee.object.name='Object'][callee.property.name='assign']",
    message: 'No merge by Object.assign: a builder writes each field (CLAUDE.md §3).',
  },
];
const NO_UNCHECKED_CUT = {
  selector:
    'CallExpression[callee.property.name=/^(slice|substring)$/] CallExpression[callee.property.name=/^(indexOf|lastIndexOf)$/]',
  message:
    'A cut at an index of -1 fails in silence: read the parts with a pattern, in a named util that refuses what does not match.',
};
const DEFAULTS_AT_THE_EDGE = [
  {
    selector:
      "LogicalExpression[operator='??'][right.type='ArrayExpression'][right.elements.length=0]",
    message: 'A missing list is settled in the schema (`.default([])`), not where it is read.',
  },
  {
    selector: "LogicalExpression[operator='??'][right.type='Literal'][right.value='']",
    message: 'A missing text is settled in the schema, not where it is read.',
  },
];
const NO_MADE_UP_ARGUMENT = {
  selector: "CallExpression > ObjectExpression > Property[value.type='Literal'][value.value='']",
  message:
    'An empty text passed to fit a signature: share a private method that takes only what it needs.',
};
const VIEWS_ARE_SCHEMAS = {
  selector: 'TSInterfaceDeclaration[id.name=/View$/]',
  message:
    "A view is a zod schema of the module's validators, its type z.infer of it in its types (D177).",
};
const TYPES_IN_TYPES = {
  selector: 'TSTypeAliasDeclaration',
  message: "A type alias lives in the module's *.types.ts, never in an interface file.",
};
const INTERFACES_IN_INTERFACE_FILES = {
  selector: 'TSInterfaceDeclaration',
  message: "An interface lives in the module's *.interface.ts, never in a types file.",
};
const CONTRACTS_IMPORT_NO_CLASS = {
  patterns: [
    {
      group: [
        '**/common/domain-error',
        '**/*.port',
        '**/config/*',
        '../config/*',
        '../../config/*',
      ],
      message:
        'A contract imports no class, port or server configuration: put what carries one in a <module>-internal file (D177).',
    },
    {
      group: ['@nestjs/*', '@prisma/*', '**/generated/**'],
      message: 'A contract imports zod, the protocol and other contracts only (D177).',
    },
  ],
};
// A Prisma type in a service, a controller or a util is a row of the database crossing the
// repository's seam: the abstract repository speaks the contract's types, its Prisma implementation
// and the mapper, which owns the select, are the only readers of the generated client (D201). A module
// wires its repositories, so it names the Prisma classes, and only them.
const GENERATED_CLIENT_STAYS = {
  group: ['**/generated/prisma', '**/generated/prisma/**', '@prisma/*'],
  message:
    "Prisma's client is read only in a module's prisma/ folder and by its mapper: everything else reads the repository's contract types (D201).",
};
const PRISMA_CLASSES_STAY = {
  group: ['**/prisma/prisma.service', '**/prisma/prisma-*'],
  message:
    "PrismaService and a Prisma repository are named only in a prisma/ folder, a mapper's row types and a module's wiring: a service injects the abstract repository (D201).",
};
const PRISMA_STAYS_IN_ITS_FOLDERS = { patterns: [GENERATED_CLIENT_STAYS, PRISMA_CLASSES_STAY] };
const MODULES_WIRE_PRISMA = { patterns: [GENERATED_CLIENT_STAYS] };
const SCHEMA_IN_CONSTANTS_MESSAGE =
  "A schema is declared in the module's validators, never in a constants file.";
const NO_SCHEMA_IN_CONSTANTS = [
  {
    selector: "CallExpression[callee.object.name='z']",
    message: SCHEMA_IN_CONSTANTS_MESSAGE,
  },
  {
    selector: 'CallExpression[callee.name=/SchemaOf$/]',
    message: SCHEMA_IN_CONSTANTS_MESSAGE,
  },
  {
    selector: 'CallExpression[callee.object.name=/Schema$/]',
    message: SCHEMA_IN_CONSTANTS_MESSAGE,
  },
  {
    selector: 'CallExpression[callee.object.property.name=/Schema$/]',
    message: SCHEMA_IN_CONSTANTS_MESSAGE,
  },
];
const APPLICATIONS_IMPORT_NO_ERROR_CLASS = {
  patterns: [
    {
      group: ['@tillerly/contracts/**/*.errors'],
      message: "Read a refusal's code from the module's constants, never an error class (D177).",
    },
  ],
};
// The features of the dashboard, in their declared order from the bottom (D198): a feature imports
// only the features of the layers below it, and only through their barrel. Two features that import
// each other made the barrels circular — held only by the order of their exports, and broken by the
// first key or path read at a module's load —, so what one needs of a feature above it moves down to
// where its concept lives. A feature not listed here can be imported by none.
const FEATURE_LAYERS = [
  [
    'credentials',
    'desktop-start',
    'machine',
    'members',
    'my-runner',
    'overview',
    'passwords',
    'permission-requests',
    'prompts',
    'tickets',
  ],
  ['actors', 'desktop-update', 'runs', 'sign-in'],
  ['harness', 'invitations', 'organization-settings', 'password-resets', 'registrations'],
  ['connectors', 'teams'],
  ['outcomes', 'policies', 'workspace'],
  ['plans'],
  ['builder'],
  ['delivery', 'triage'],
  ['runner', 'worktrees'],
];
const FEATURE_ZONES = FEATURE_LAYERS.flatMap((layer, depth) => {
  const below = FEATURE_LAYERS.slice(0, depth).flat();
  return layer.map((feature) => ({
    files: [`apps/web/src/features/${feature}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: APPLICATIONS_IMPORT_NO_ERROR_CLASS.patterns.concat([
            {
              group: ['@/features/*'].concat(below.map((name) => `!@/features/${name}`)),
              message: `${feature} imports only the features of the layers below it (FEATURE_LAYERS, D198): move what it needs down to where its concept lives.`,
            },
            {
              group: ['@/features/*/**'],
              message: 'Another feature is read through its barrel only, @/features/<name> (D198).',
            },
          ]),
        },
      ],
    },
  }));
});
const SILENT_HANDLER = ':matches(ArrowFunctionExpression, FunctionExpression)[params.length=0]';
const SILENT_CATCH_HANDLERS = [
  `CallExpression[callee.property.name='catch'] > ${SILENT_HANDLER}`,
  `CallExpression[callee.property.name='then'][arguments.length=2] > ${SILENT_HANDLER}:nth-child(2)`,
];
const EMPTY_ANSWERS = [
  "[body.type='ArrayExpression'][body.elements.length=0]",
  "[body.type='Literal'][body.raw=/^(null|false)$/]",
  "[body.type='Identifier'][body.name='undefined']",
  ' > BlockStatement[body.length=0]',
  " > BlockStatement[body.length=1] > ReturnStatement[argument.type='ArrayExpression'][argument.elements.length=0]",
  " > BlockStatement[body.length=1] > ReturnStatement[argument.type='Literal'][argument.raw=/^(null|false)$/]",
  " > BlockStatement[body.length=1] > ReturnStatement[argument.type='Identifier'][argument.name='undefined']",
];
const NO_SILENT_CATCH = SILENT_CATCH_HANDLERS.flatMap((handler) =>
  EMPTY_ANSWERS.map((answer) => `${handler}${answer}`),
).map((selector) => ({
  selector,
  message:
    'A catch that answers an empty value fails open in silence: read the failure it expects with a schema and let any other throw (standards-review).',
}));
// An `if` written as a list of zero or one item (D208): made by `listOf` or `itemsWhen`, by a filter or
// a flatMap of a literal of one item, or by a ternary whose other branch is empty — then looped over,
// given to a `forEach`, or read back by its first item. The chain between the two (`.filter(…)`,
// `.map(…)`, which keep one item one) is followed LIST_STEPS deep; a list kept in a variable first is
// the review's to see.
const LIST_STEPS = 2;
const OPTIONAL_LISTS = [
  'CallExpression[callee.property.name=/^(listOf|itemsWhen)$/]',
  "CallExpression[callee.property.name=/^(filter|flatMap)$/][callee.object.type='ArrayExpression'][callee.object.elements.length=1]",
  "ConditionalExpression[alternate.type='ArrayExpression'][alternate.elements.length=0]",
  "ConditionalExpression[consequent.type='ArrayExpression'][consequent.elements.length=0]",
];
const LIST_READERS = [
  'ForOfStatement',
  "CallExpression[callee.property.name='forEach'] > MemberExpression.callee",
  "CallExpression[callee.property.name='at'][arguments.0.value=0] > MemberExpression.callee",
  'MemberExpression[computed=true][property.value=0]',
];
const NO_LIST_AS_IF = LIST_READERS.flatMap((reader) =>
  Array.from({ length: LIST_STEPS + 1 }, (_, steps) =>
    OPTIONAL_LISTS.map((list) => {
      const field = reader === 'ForOfStatement' ? 'right' : 'object';
      const step = 'MemberExpression.callee[property.name=/^(filter|map)$/]';
      const chain = ` > CallExpression.${field} > ${step}`;
      const rest = ` > CallExpression.object > ${step}`;
      return steps === 0
        ? `${reader} > ${list}.${field}`
        : `${reader}${chain}${rest.repeat(steps - 1)} > ${list}.object`;
    }),
  ).flat(),
).map((selector) => ({
  selector,
  message:
    'An `if` written as a list of zero or one item: return early when there is nothing to do, then do it (D208).',
}));
const NO_SKIP_DUPLICATES = {
  selector: "Property[key.name='skipDuplicates'], Property[key.value='skipDuplicates']",
  message:
    'skipDuplicates skips every unique index, partial ones too: name the conflict (ON CONFLICT (<its key>) DO NOTHING).',
};
const NAMED_PARAMETER_TYPES = {
  selector: ':function > Identifier[typeAnnotation.typeAnnotation.type="TSTypeLiteral"]',
  message:
    'A parameter typed by an object literal: name its shape (an interface of the contract, a type of the test).',
};
const CASES_CAST_ONCE = {
  selector: ':matches(TSAsExpression, TSTypeAssertion) > MemberExpression[computed=true]',
  message:
    "A table's entry cast: read a table of cases through viewOf (the dashboard), the one place that casts.",
};
// The two forms of an import `no-restricted-imports` does not read — a dynamic `import()` and a type's
// `typeof import()` — would carry Prisma's client past PRISMA_STAYS_IN_ITS_FOLDERS: it is imported
// statically, where it is read (D201).
const PRISMA_LOADED_STATICALLY_MESSAGE =
  "Prisma's client is imported statically, in a module's prisma/ folder or its mapper (D201).";
const PRISMA_LOADED_STATICALLY = [
  {
    selector: 'ImportExpression[source.value=/generated\\/prisma|^@prisma\\//]',
    message: PRISMA_LOADED_STATICALLY_MESSAGE,
  },
  {
    selector: 'TSImportType[argument.literal.value=/generated\\/prisma|^@prisma\\//]',
    message: PRISMA_LOADED_STATICALLY_MESSAGE,
  },
];
// What a person reads says machine, never Runner (D205): the words of the bundles, a refusal, why a session
// waits, a line of its log. Three places name it still: the service's own log, the endings said before,
// which the sessions ended then keep, and 'Tillerly Runner', the name of the files the system holds.
const MACHINE_MESSAGE =
  'Say machine, never Runner, in what a person reads (D205): Runner is the word of the code and of its log.';
const READ_BY_A_PERSON = [
  'CallExpression[callee.property.name=/^(log|warn|error|debug)$/]',
  "NewExpression[callee.name='Logger']",
  'VariableDeclarator[id.name=/^FORMER_/]',
]
  .map((unread) => `:not(${unread} *)`)
  .join('');
const MACHINE_ON_SCREEN = [
  'Literal[value=WORD]',
  'TemplateElement[value.raw=WORD]',
  'JSXText[value=WORD]',
].map((text) => ({
  selector: `${text.replace('WORD', '/(?<!Tillerly )\\bRunners?\\b/')}${READ_BY_A_PERSON}`,
  message: MACHINE_MESSAGE,
}));
const SOURCE_SYNTAX_BUT_CASES = [
  NO_SPREAD,
  PRISMA_LOADED_STATICALLY,
  NO_UNCHECKED_CUT,
  MAX_PARAMS,
  NO_SILENT_CATCH,
  NO_LIST_AS_IF,
  NO_SKIP_DUPLICATES,
  NAMED_PARAMETER_TYPES,
  MACHINE_ON_SCREEN,
].flat();
const SOURCE_SYNTAX = SOURCE_SYNTAX_BUT_CASES.concat(CASES_CAST_ONCE);
const PROVIDERS_SYNTAX = SOURCE_SYNTAX.concat(
  DEFAULTS_AT_THE_EDGE,
  NO_MADE_UP_ARGUMENT,
  VIEWS_ARE_SCHEMAS,
);
const NO_DUPLICATE_IMPORTS = ['error', { allowSeparateTypeImports: true }];
// A rule of a request written as a pattern alone: zod's refusal reads the regular expression to the
// caller ("must match pattern /^(?:(?:\\*\\.)?[a-z0-9]…$/ at host"), never what the field takes.
const PATTERN_IN_WORDS = {
  selector: "CallExpression[callee.property.name='regex'][arguments.length=1]",
  message:
    'Give .regex the rule in words, as its second argument: alone, a 400 reads the pattern to the caller.',
};
// An infinite query whose pages go on after the list was left: two pages read again while another tenant
// was shown put its rows among the first one's. A function written as its queryFn, or one that reads the
// page asked and not the signal that stops the list.
const PAGES_READ_IN_TURN = [
  "CallExpression[callee.name=/^(useInfiniteQuery|infiniteQueryOptions)$/] Property[key.name='queryFn'] > :matches(ArrowFunctionExpression, FunctionExpression)",
  "ObjectPattern:has(> Property[key.name='pageParam']):not(:has(> Property[key.name='signal']))",
  "MemberExpression[property.name='pageParam']",
].map((selector) => ({
  selector,
  message:
    'Read the pages of a list with pageInTurn of lib/query/page-in-turn.ts, which stops with it.',
}));
const FOCUS_BACK = {
  selector:
    "JSXAttribute[name.name='onCloseAutoFocus'] > JSXExpressionContainer > ArrowFunctionExpression",
  message:
    'Give the focus back with focusBackTo of @tillerly/ui/molecules/focus-back, or a named handler, not an inline one written again.',
};
const ERROR_PROP_UNKNOWN = {
  selector: "TSPropertySignature[key.name='error'] > TSTypeAnnotation > TSUnknownKeyword",
  message: 'A failure is Error | null, as TanStack Query gives it: not unknown.',
};
const WINDOW_LOCATION = [
  {
    selector:
      "CallExpression > MemberExpression.callee[object.object.name='window'][object.property.name='location']",
    message: 'Leave the application through replaceWholePage of lib/pages/whole-page.ts.',
  },
  {
    selector:
      "AssignmentExpression > MemberExpression.left[object.object.name='window'][object.property.name='location']",
    message: 'Leave the application through replaceWholePage of lib/pages/whole-page.ts.',
  },
];
// A key read inside a function is read when the function is called, not at the module's load: a
// table of functions over the keys (lib/query/effects.ts) reads them when a write runs.
const READ_WHEN_CALLED = ':not(:function MemberExpression)';
const KEYS_AT_MODULE_LOAD = [
  'Program > VariableDeclaration > VariableDeclarator',
  'Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator',
].flatMap((declarator) =>
  [
    `${declarator} > MemberExpression[object.name=/Keys$/]`,
    `${declarator} > ArrayExpression MemberExpression[object.name=/Keys$/]${READ_WHEN_CALLED}`,
    `${declarator} > CallExpression MemberExpression[object.name=/Keys$/]${READ_WHEN_CALLED}`,
    `${declarator} > ObjectExpression MemberExpression[object.name=/Keys$/]${READ_WHEN_CALLED}`,
  ].map((selector) => ({
    selector,
    message:
      'A key object read at module load is in no tenant: build the keys in a function, read when a write or a read is made.',
  })),
);
const TYPESCRIPT_FILES = [
  'apps/*/src/**/*.{ts,tsx}',
  'apps/*/test/**/*.{ts,tsx}',
  'packages/*/src/**/*.{ts,tsx}',
  'e2e/**/*.{ts,mts}',
  'apps/desktop/e2e/**/*.mts',
  'apps/desktop/window/src/**/*.{ts,tsx}',
];
const JAVASCRIPT_FILES = ['**/*.{js,mjs,cjs}'];
const TEST_FILES = [
  'apps/*/test/**/*.{ts,tsx}',
  'apps/*/src/**/*.test.{ts,tsx}',
  'packages/*/src/**/*.test.{ts,tsx}',
  'e2e/**/*.{ts,mts}',
  'apps/desktop/e2e/**/*.mts',
];
// The sources SonarQube's set reads: neither the tests nor what they stand on.
const NOT_FOR_SONAR = TEST_FILES.concat('apps/*/src/test/**/*.{ts,tsx}');
// A function's limits, the same in the sources and in the scripts, which no type is read of.
const FUNCTION_LIMITS = {
  'sonarjs/cognitive-complexity': ['error', COGNITIVE_COMPLEXITY],
  complexity: ['error', { max: CYCLOMATIC_COMPLEXITY }],
};
// The rules of SonarQube's recommended set that find no defect here (D165), each with what it took
// for one when its sites were read.
const SONAR_RULES_OFF = {
  // A part of a split or of a destructured list compared with undefined: its type never says it may
  // be missing, the value may be.
  'sonarjs/different-types-comparison': 'off',
  // A guard that answers true or throws, as Nest asks of it.
  'sonarjs/no-invariant-returns': 'off',
  // A sort of keys or file names by code unit, the same on every machine; localeCompare is not.
  'sonarjs/no-alphabetical-sort': 'off',
  // no-nested-ternary reads it already.
  'sonarjs/no-nested-conditional': 'off',
  // A constant named for a password, never one: the encoding of a password link's hash, the hash of
  // nobody's password. A secret written in a source is no-hardcoded-secrets', which stays on.
  'sonarjs/no-hardcoded-passwords': 'off',
  // The link-local ranges the egress proxy refuses; the transport of the SMTP URL the service is
  // configured with.
  'sonarjs/no-hardcoded-ip': 'off',
  'sonarjs/no-clear-text-protocols': 'off',
};
const NO_BARE_SCANNER = {
  object: 'ts',
  property: 'createScanner',
  message:
    "The scanner alone reads JSX and a template's text as code: read comments off the syntax tree (ts.getLeadingCommentRanges, ts.getTrailingCommentRanges).",
};
const PACKAGE_WORDS = [
  {
    selector:
      "CallExpression[callee.name='useTranslation'][arguments.length=0]:not([typeArguments])",
    message:
      'Name UI_NAMESPACE: the package has words of its own, never the application’s default.',
  },
  {
    selector: 'Literal[value=/^(common|shell|errors):/]',
    message: 'A key of an application’s bundle in the package: its words are under UI_NAMESPACE.',
  },
];
const DUPLICATE_STRING_THRESHOLD = 3;
// ESLint's configuration of the whole repository (D165): what no rule reads, then the rules of
// every TypeScript file — complexity, no spread, the typed rules —, and the syntax each package or
// kind of file refuses, every rule's message the defect it is there for. SonarQube's recommended set
// comes first, on the sources alone: a block after it overrides its thresholds.
export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/generated/**',
      'e2e/.stack/**',
      '**/bundle/**',
      'apps/desktop/release/**',
      'apps/desktop/stage/**',
      'packages/ui/src/atoms/**',
      'design/**',
      '.claude/worktrees/**',
    ],
  },
  {
    files: TYPESCRIPT_FILES,
    ignores: NOT_FOR_SONAR,
    plugins: { sonarjs },
    rules: sonarjs.configs.recommended.rules,
  },
  { files: TYPESCRIPT_FILES, ignores: NOT_FOR_SONAR, rules: SONAR_RULES_OFF },
  { files: TYPESCRIPT_FILES, ignores: TEST_FILES, rules: FUNCTION_LIMITS },
  { files: JAVASCRIPT_FILES, plugins: { sonarjs }, rules: FUNCTION_LIMITS },
  {
    files: TYPESCRIPT_FILES,
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    plugins: { '@typescript-eslint': tseslint.plugin, sonarjs },
    rules: {
      'max-depth': ['error', MAX_DEPTH],
      'no-nested-ternary': 'error',
      'sonarjs/no-duplicate-string': ['error', { threshold: DUPLICATE_STRING_THRESHOLD }],
      'no-restricted-syntax': ['error'].concat(SOURCE_SYNTAX),
      'no-duplicate-imports': NO_DUPLICATE_IMPORTS,
      '@typescript-eslint/no-unnecessary-condition': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  {
    files: ['apps/api/src/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(SOURCE_SYNTAX, VIEWS_ARE_SCHEMAS),
    },
  },
  // Before the contracts' block, which matches some of the same files: a flat configuration keeps the
  // options of the last block for a file, and the contracts' own refuse the generated client too.
  {
    files: ['apps/api/src/**/*.ts'],
    ignores: ['**/prisma/**', '**/*.mapper.ts', 'apps/api/src/generated/**'],
    rules: { 'no-restricted-imports': ['error', PRISMA_STAYS_IN_ITS_FOLDERS] },
  },
  {
    files: ['apps/api/src/**/*.module.ts'],
    ignores: ['**/prisma/**'],
    rules: { 'no-restricted-imports': ['error', MODULES_WIRE_PRISMA] },
  },
  {
    files: ['apps/api/src/**/*.{validators,types,interface,constants}.ts'],
    ignores: [
      '**/*-internal.*',
      '**/prisma/**',
      'apps/api/src/config/**',
      'apps/api/src/providers/**',
    ],
    rules: { 'no-restricted-imports': ['error', CONTRACTS_IMPORT_NO_CLASS] },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}', 'apps/admin/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', APPLICATIONS_IMPORT_NO_ERROR_CLASS] },
  },
  FEATURE_ZONES,
  {
    files: ['apps/api/src/providers/**/*.ts'],
    ignores: ['**/*.validators.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(PROVIDERS_SYNTAX),
    },
  },
  {
    files: ['apps/api/src/**/*.constants.ts'],
    ignores: ['apps/api/src/providers/**'],
    rules: {
      'no-restricted-syntax': ['error'].concat(
        SOURCE_SYNTAX,
        VIEWS_ARE_SCHEMAS,
        NO_SCHEMA_IN_CONSTANTS,
      ),
    },
  },
  {
    files: ['apps/api/src/providers/**/*.constants.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(
        SOURCE_SYNTAX,
        DEFAULTS_AT_THE_EDGE,
        NO_MADE_UP_ARGUMENT,
        VIEWS_ARE_SCHEMAS,
        NO_SCHEMA_IN_CONSTANTS,
      ),
    },
  },
  {
    files: ['apps/api/src/**/*.validators.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(SOURCE_SYNTAX, VIEWS_ARE_SCHEMAS, PATTERN_IN_WORDS),
    },
  },
  {
    files: ['apps/runner/src/protocol/**/*.validators.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(SOURCE_SYNTAX, PATTERN_IN_WORDS),
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}', 'apps/admin/src/**/*.{ts,tsx}'],
    ignores: ['**/lib/pages/whole-page.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(
        SOURCE_SYNTAX,
        FOCUS_BACK,
        PAGES_READ_IN_TURN,
        ERROR_PROP_UNKNOWN,
        WINDOW_LOCATION,
      ),
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['**/lib/pages/whole-page.ts', '**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error'].concat(
        SOURCE_SYNTAX,
        FOCUS_BACK,
        PAGES_READ_IN_TURN,
        ERROR_PROP_UNKNOWN,
        WINDOW_LOCATION,
        KEYS_AT_MODULE_LOAD,
      ),
    },
  },
  {
    files: ['packages/ui/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error'].concat(SOURCE_SYNTAX, FOCUS_BACK, PACKAGE_WORDS),
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-router',
              message: 'The interface’s package does not route: take the link as a prop.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/**/*.interface.ts'],
    ignores: ['apps/api/src/providers/**'],
    rules: {
      'no-restricted-syntax': ['error'].concat(SOURCE_SYNTAX, VIEWS_ARE_SCHEMAS, TYPES_IN_TYPES),
    },
  },
  {
    files: ['apps/api/src/**/*.types.ts'],
    ignores: ['apps/api/src/providers/**'],
    rules: {
      'no-restricted-syntax': ['error'].concat(
        SOURCE_SYNTAX,
        VIEWS_ARE_SCHEMAS,
        INTERFACES_IN_INTERFACE_FILES,
      ),
    },
  },
  {
    files: ['apps/api/src/providers/**/*.interface.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(PROVIDERS_SYNTAX, TYPES_IN_TYPES),
    },
  },
  {
    files: ['apps/api/src/providers/**/*.types.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(PROVIDERS_SYNTAX, INTERFACES_IN_INTERFACE_FILES),
    },
  },
  {
    files: ['apps/runner/src/**/*.interface.ts', 'apps/desktop/src/**/*.interface.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(SOURCE_SYNTAX, TYPES_IN_TYPES),
    },
  },
  {
    files: ['apps/runner/src/**/*.types.ts', 'apps/desktop/src/**/*.types.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(SOURCE_SYNTAX, INTERFACES_IN_INTERFACE_FILES),
    },
  },
  {
    files: TEST_FILES,
    rules: {
      'sonarjs/no-duplicate-string': 'off',
      'no-restricted-syntax': ['error'].concat(NO_SPREAD, NO_UNCHECKED_CUT, NAMED_PARAMETER_TYPES),
    },
  },
  {
    files: ['apps/web/src/lib/kind-views.ts'],
    rules: {
      'no-restricted-syntax': ['error'].concat(
        SOURCE_SYNTAX_BUT_CASES,
        FOCUS_BACK,
        PAGES_READ_IN_TURN,
        ERROR_PROP_UNKNOWN,
        WINDOW_LOCATION,
        KEYS_AT_MODULE_LOAD,
      ),
    },
  },
  {
    files: TYPESCRIPT_FILES.concat(JAVASCRIPT_FILES),
    rules: { 'no-restricted-properties': ['error', NO_BARE_SCANNER] },
  },
);
