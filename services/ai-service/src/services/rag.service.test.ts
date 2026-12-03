import { describe, it, expect } from 'vitest';
import { CommentType, Severity } from '@aicr/shared';
import {
  RAG_CONFIG,
  GEMINI_CONFIG,
  chunkCodeWithOverlap,
  formatLineNumberedCode,
  resolveGenerationTemperature,
  retrieveRagContext,
  sanitizeAndGroundReview,
} from './rag.service';

describe('RAG & Gemini Refinement Parameters', () => {
  it('uses low-temperature precision defaults by review mode', () => {
    expect(GEMINI_CONFIG.defaultModel).toBeTruthy();
    expect(GEMINI_CONFIG.topP).toBeLessThanOrEqual(0.9);
    expect(resolveGenerationTemperature('security')).toBe(0.1);
    expect(resolveGenerationTemperature('standard')).toBe(0.15);
    expect(resolveGenerationTemperature('style')).toBe(0.2);
  });

  it('chunks large files with line overlap', () => {
    const code = Array.from({ length: 240 }, (_, i) => `const v${i + 1} = ${i + 1};`).join('\n');
    const chunks = chunkCodeWithOverlap(code, 100, 20);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0].startLine).toBe(1);
    expect(chunks[1].startLine).toBeLessThanOrEqual(chunks[0].endLine);
    expect(chunks[chunks.length - 1].endLine).toBe(240);
  });

  it('formats numbered lines accurately for grounding', () => {
    const { formatted, totalLines, truncated } = formatLineNumberedCode('const a = 1;\nconst b = 2;', 1);
    expect(totalLines).toBe(2);
    expect(truncated).toBe(false);
    expect(formatted).toContain('L0001: const a = 1;');
    expect(formatted).toContain('L0002: const b = 2;');
  });

  it('retrieves relevant security and sibling file context within RAG budget', () => {
    const code = [
      "import { verifyUser } from './auth';",
      'export async function fetchUser(db: any, userId: string) {',
      '  const sql = "SELECT * FROM users WHERE id = " + userId;',
      '  return db.query(sql);',
      '}',
    ].join('\n');

    const rag = retrieveRagContext({
      code,
      language: 'typescript',
      mode: 'security',
      filePath: 'src/users.ts',
      relatedFiles: [
        {
          path: 'src/auth.ts',
          language: 'typescript',
          summary: 'export function verifyUser(token: string): boolean',
        },
        {
          path: 'src/unrelated.css',
          language: 'css',
          summary: 'body { color: white; }',
        },
      ],
    });

    expect(rag.items.length).toBeGreaterThan(0);
    expect(rag.items.length).toBeLessThanOrEqual(RAG_CONFIG.topK);
    expect(rag.items.some((i) => i.id === 'sec-injection')).toBe(true);
    expect(rag.items.some((i) => i.id === 'sibling:src/auth.ts')).toBe(true);
    expect(rag.formattedContext.length).toBeLessThanOrEqual(RAG_CONFIG.maxContextChars);
  });

  it('grounds and deduplicates AI output lines, enums, and scores', () => {
    const cleaned = sanitizeAndGroundReview(
      {
        overall_score: 142,
        summary: '  SQL injection risk detected.  ',
        issues: [
          {
            line: 999,
            type: 'invalid_type' as CommentType,
            severity: 'critical' as Severity,
            message: 'SQL injection vulnerability',
            suggestion: 'Use parameterized query',
            improved_code: 'L0003: db.query("SELECT * FROM users WHERE id = $1", [userId]);',
          },
          {
            line: 999,
            type: 'invalid_type' as CommentType,
            severity: 'critical' as Severity,
            message: 'SQL injection vulnerability',
            suggestion: 'Duplicate finding',
          },
        ],
        positives: ['Clear function name'],
        overall_suggestions: ['Add integration tests'],
      },
      10
    );

    expect(cleaned.overall_score).toBe(100);
    expect(cleaned.summary).toBe('SQL injection risk detected.');
    expect(cleaned.issues).toHaveLength(1);
    expect(cleaned.issues[0].line).toBe(10);
    expect(cleaned.issues[0].type).toBe(CommentType.BEST_PRACTICE);
    expect(cleaned.issues[0].improved_code).toBe(
      'db.query("SELECT * FROM users WHERE id = $1", [userId]);'
    );
  });
});
