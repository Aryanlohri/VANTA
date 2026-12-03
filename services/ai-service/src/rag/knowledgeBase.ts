export interface RagDocument {
  id: string;
  title: string;
  languages: string[];
  modes: string[];
  keywords: string[];
  guidance: string;
}

export const REVIEW_KNOWLEDGE_BASE: RagDocument[] = [
  {
    id: 'sec-injection',
    title: 'Injection & Unsafe Sink Guardrails',
    languages: ['*'],
    modes: ['security', 'standard'],
    keywords: [
      'query', 'select', 'insert', 'update', 'delete', 'sql', 'raw', 'exec',
      'spawn', 'eval', 'function', 'innerhtml', 'dangerouslysetinnerhtml',
      'template', 'interpolate', 'shell', 'subprocess', 'system',
    ],
    guidance:
      'Flag string-concatenated or template-interpolated SQL/shell commands, eval/Function execution, and unsanitized HTML sinks. Require parameterized queries, execFile/spawn with arg arrays, or strict sanitization. Do not flag parameterized bindings or static constant strings.',
  },
  {
    id: 'sec-auth-crypto',
    title: 'Authentication, Secrets & Timing-Safe Verification',
    languages: ['*'],
    modes: ['security', 'standard'],
    keywords: [
      'jwt', 'token', 'secret', 'password', 'hmac', 'crypto', 'hash',
      'signature', 'verify', 'timingsafeequal', 'auth', 'bearer', 'cookie',
      'session', 'encrypt', 'decrypt', 'apikey', 'api_key', 'x-internal-secret',
    ],
    guidance:
      'Verify secrets are never hardcoded or logged, JWT verification enforces explicit algorithms/exp, HMAC comparisons check buffer length before timingSafeEqual, and authorization checks enforce resource ownership server-side.',
  },
  {
    id: 'sec-ssrf-path',
    title: 'SSRF, Open Redirect & Path Traversal',
    languages: ['*'],
    modes: ['security', 'standard'],
    keywords: [
      'fetch', 'axios', 'http', 'url', 'redirect', 'path', 'join', 'resolve',
      'readfile', 'writefile', 'fs', 'req.query', 'req.params', 'req.body',
    ],
    guidance:
      'Ensure user-supplied URLs or file paths are validated against allowlists or canonicalized (path.resolve + prefix check) before network fetches, redirects, or filesystem access.',
  },
  {
    id: 'perf-async-leaks',
    title: 'Async Concurrency, Resource Cleanup & Memory Leaks',
    languages: ['javascript', 'typescript', 'go', 'python', 'rust'],
    modes: ['performance', 'standard'],
    keywords: [
      'async', 'await', 'promise', 'useeffect', 'addeventlistener', 'setinterval',
      'settimeout', 'subscribe', 'socket', 'stream', 'redis', 'pool', 'goroutine',
      'go ', 'defer', 'channel', 'with ', 'open(', 'requestanimationframe',
    ],
    guidance:
      'Check for unhandled Promise rejections, sequential awaits inside loops that can use Promise.all with bounded concurrency, missing cleanup in React useEffect/listeners/timers/RAF, unclosed streams/DB cursors, or unbounded goroutines.',
  },
  {
    id: 'perf-complexity-queries',
    title: 'Algorithmic Complexity & N+1 Data Access',
    languages: ['*'],
    modes: ['performance', 'standard'],
    keywords: [
      'for', 'while', 'map', 'filter', 'find', 'includes', 'indexof', 'reduce',
      'sort', 'regex', 'regexp', 'await', 'db', 'knex', 'prisma', 'cache', 'redis',
    ],
    guidance:
      'Identify N+1 database/HTTP calls inside loops, O(n^2) nested array lookups replaceable by Set/Map, unbounded SELECT queries lacking pagination, and catastrophic-backtracking regex patterns on untrusted input.',
  },
  {
    id: 'ts-js-correctness',
    title: 'TypeScript & React State Correctness',
    languages: ['typescript', 'javascript'],
    modes: ['standard', 'style', 'performance'],
    keywords: [
      'any', 'unknown', 'interface', 'type', 'usestate', 'useeffect', 'usememo',
      'usecallback', 'ref', 'key', 'map(', 'null', 'undefined', 'strict', 'try', 'catch',
    ],
    guidance:
      'Catch missing React list keys, impure calls (Date.now/Math.random) during render, synchronous setState inside effects, silent empty catch blocks, unsafe non-null assertions (!), and pervasive `any` masking runtime mismatches.',
  },
  {
    id: 'py-correctness',
    title: 'Python Safety & Idiomatic Patterns',
    languages: ['python'],
    modes: ['standard', 'security', 'performance', 'style'],
    keywords: [
      'def', 'async', 'except', 'with', 'dict', 'list', 'typing', 'optional',
      'subprocess', 'pickle', 'yaml', 'dataclass', 'generator',
    ],
    guidance:
      'Flag mutable default arguments (e.g., `def f(x=[])`), bare `except:`, unsafe `pickle.loads`/`yaml.load`, missing `with` context managers on I/O, and missing type annotations on public boundaries.',
  },
  {
    id: 'go-rust-systems',
    title: 'Go & Rust Error & Ownership Safety',
    languages: ['go', 'rust'],
    modes: ['standard', 'performance', 'security'],
    keywords: [
      'err', 'unwrap', 'expect', 'clone', 'mutex', 'lock', 'defer', 'context',
      'slice', 'make', 'channel', 'unsafe', 'lifetime',
    ],
    guidance:
      'In Go, verify all returned errors are checked, contexts propagate cancellation, and `defer` does not capture loop variables or swallow close errors. In Rust, flag `.unwrap()`/`.expect()` on fallible runtime paths and unnecessary `.clone()` on borrowed references.',
  },
  {
    id: 'style-maintainability',
    title: 'Architecture, Cohesion & Edge-Case Clarity',
    languages: ['*'],
    modes: ['style', 'standard'],
    keywords: [
      'class', 'function', 'export', 'import', 'switch', 'if', 'else',
      'throw', 'error', 'return', 'const', 'let',
    ],
    guidance:
      'Prefer early returns to flatten deep nesting, extract duplicated non-trivial logic into focused helpers, and ensure error messages preserve actionable context without leaking sensitive internals.',
  },
];
