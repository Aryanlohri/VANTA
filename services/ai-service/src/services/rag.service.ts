import { CommentType, Severity } from '@aicr/shared';
import type { AIReviewResponse, AIIssue, RelatedFileContext } from '@aicr/shared';
import { REVIEW_KNOWLEDGE_BASE, type RagDocument } from '../rag/knowledgeBase';

export const RAG_CONFIG = {
  chunkMaxLines: Number(process.env.RAG_CHUNK_LINES) || 180,
  chunkOverlapLines: Number(process.env.RAG_CHUNK_OVERLAP) || 24,
  topK: Number(process.env.RAG_TOP_K) || 5,
  minRelevanceScore: Number(process.env.RAG_MIN_SCORE) || 0.15,
  maxContextChars: Number(process.env.RAG_MAX_CONTEXT_CHARS) || 3600,
  maxCodeChars: Number(process.env.RAG_MAX_CODE_CHARS) || 48000,
  cacheVersion: 'rag-v2',
} as const;

export const GEMINI_CONFIG = {
  defaultModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  temperatureByMode: {
    security: 0.1,
    performance: 0.15,
    standard: 0.15,
    style: 0.2,
  } as Record<string, number>,
  topP: Number(process.env.GEMINI_TOP_P) || 0.85,
  topK: Number(process.env.GEMINI_TOP_K) || 32,
  maxOutputTokens: Number(process.env.GEMINI_MAX_OUTPUT_TOKENS) || 8192,
} as const;

export function resolveGenerationTemperature(mode?: string): number {
  const envTemp = process.env.GEMINI_TEMPERATURE;
  if (envTemp !== undefined && envTemp !== '') {
    const parsed = Number(envTemp);
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 2) {
      return parsed;
    }
  }
  return GEMINI_CONFIG.temperatureByMode[mode || 'standard'] ?? 0.15;
}

export interface CodeChunk {
  index: number;
  startLine: number;
  endLine: number;
  content: string;
}

/**
 * Splits large source files into overlapping line-bounded chunks, preferring
 * blank-line or block-end boundaries near the target chunk size so symbols stay intact.
 */
export function chunkCodeWithOverlap(
  code: string,
  maxLines: number = RAG_CONFIG.chunkMaxLines,
  overlap: number = RAG_CONFIG.chunkOverlapLines
): CodeChunk[] {
  const lines = code.split(/\r?\n/);
  if (lines.length <= maxLines) {
    return [{ index: 0, startLine: 1, endLine: lines.length, content: code }];
  }

  const safeOverlap = Math.max(0, Math.min(overlap, Math.floor(maxLines / 2)));
  const chunks: CodeChunk[] = [];
  let cursor = 0;
  let index = 0;

  while (cursor < lines.length) {
    const hardEnd = Math.min(lines.length, cursor + maxLines);
    let end = hardEnd;

    if (hardEnd < lines.length) {
      const searchStart = Math.max(cursor + Math.floor(maxLines * 0.65), cursor + 1);
      for (let i = hardEnd - 1; i >= searchStart; i--) {
        const trimmed = lines[i].trim();
        if (trimmed === '' || trimmed === '}' || trimmed === '};') {
          end = i + 1;
          break;
        }
      }
    }

    chunks.push({
      index,
      startLine: cursor + 1,
      endLine: end,
      content: lines.slice(cursor, end).join('\n'),
    });

    if (end >= lines.length) break;
    cursor = Math.max(cursor + 1, end - safeOverlap);
    index++;
  }

  return chunks;
}

/**
 * Adds zero-padded 1-based line numbers (`L0001: ...`) to ground line citations,
 * truncating safely on line boundaries if the payload exceeds `maxChars`.
 */
export function formatLineNumberedCode(
  code: string,
  startLine = 1,
  maxChars: number = RAG_CONFIG.maxCodeChars
): { formatted: string; totalLines: number; truncated: boolean } {
  const lines = code.split(/\r?\n/);
  const totalLines = lines.length;
  const padWidth = Math.max(4, String(startLine + totalLines - 1).length);

  const out: string[] = [];
  let chars = 0;
  let truncated = false;

  for (let i = 0; i < lines.length; i++) {
    const num = String(startLine + i).padStart(padWidth, '0');
    const formattedLine = `L${num}: ${lines[i]}`;
    if (chars + formattedLine.length + 1 > maxChars && out.length > 0) {
      truncated = true;
      break;
    }
    out.push(formattedLine);
    chars += formattedLine.length + 1;
  }

  return { formatted: out.join('\n'), totalLines, truncated };
}

export function tokenizeForRetrieval(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_./-]+/)
    .filter((t) => t.length >= 2);
}

export interface StructuralSignals {
  imports: string[];
  symbols: string[];
  tokenFrequencies: Map<string, number>;
}

export function extractStructuralSignals(code: string): StructuralSignals {
  const imports: string[] = [];
  const symbols: string[] = [];
  const lines = code.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(import\s|from\s+\S+\s+import|require\(|use\s)/.test(trimmed) && imports.length < 24) {
      imports.push(trimmed.slice(0, 120));
    }
    const symMatch = trimmed.match(
      /^(?:export\s+)?(?:async\s+)?(?:function|class|interface|type|enum|def|fn|func|struct)\s+([A-Za-z_][A-Za-z0-9_]*)/
    );
    if (symMatch && symbols.length < 30) {
      symbols.push(symMatch[1]);
    }
  }

  const tokenFrequencies = new Map<string, number>();
  for (const token of tokenizeForRetrieval(code)) {
    tokenFrequencies.set(token, (tokenFrequencies.get(token) || 0) + 1);
  }

  return { imports, symbols, tokenFrequencies };
}

export interface RetrievedContextItem {
  id: string;
  title: string;
  source: 'knowledge_base' | 'sibling_file';
  score: number;
  content: string;
}

export function retrieveRagContext(params: {
  code: string;
  language: string | null;
  mode?: string;
  filePath?: string;
  relatedFiles?: RelatedFileContext[];
}): {
  signals: StructuralSignals;
  items: RetrievedContextItem[];
  formattedContext: string;
} {
  const { code, language, mode = 'standard', filePath = '', relatedFiles = [] } = params;
  const signals = extractStructuralSignals(code);
  const langLower = language?.toLowerCase() || '';
  const importsText = signals.imports.join(' ').toLowerCase();

  const scored: RetrievedContextItem[] = [];

  const scoreDoc = (doc: RagDocument): number => {
    const langMatch =
      doc.languages.includes('*') || (langLower !== '' && doc.languages.includes(langLower));
    if (!langMatch) return 0;

    let tfScore = 0;
    let matchedKeywords = 0;
    for (const kw of doc.keywords) {
      const freq = signals.tokenFrequencies.get(kw) || 0;
      if (freq > 0) {
        matchedKeywords++;
        // BM25-style TF saturation: k1 = 1.2
        tfScore += (freq * 2.2) / (freq + 1.2);
      } else if (code.toLowerCase().includes(kw)) {
        matchedKeywords++;
        tfScore += 0.65;
      }
    }

    if (matchedKeywords === 0 && !doc.modes.includes(mode)) return 0;

    const keywordDensity = tfScore / Math.max(1, doc.keywords.length * 0.4);
    const modeBoost = doc.modes.includes(mode) ? 0.45 : 0;
    const langBoost = !doc.languages.includes('*') && doc.languages.includes(langLower) ? 0.35 : 0;

    return Number((keywordDensity + modeBoost + langBoost).toFixed(3));
  };

  for (const doc of REVIEW_KNOWLEDGE_BASE) {
    const score = scoreDoc(doc);
    if (score >= RAG_CONFIG.minRelevanceScore) {
      scored.push({
        id: doc.id,
        title: doc.title,
        source: 'knowledge_base',
        score,
        content: doc.guidance,
      });
    }
  }

  for (const sibling of relatedFiles) {
    if (!sibling.path || sibling.path === filePath || !sibling.summary) continue;
    const siblingTokens = tokenizeForRetrieval(`${sibling.path} ${sibling.summary}`);
    let overlap = 0;
    for (const tok of siblingTokens) {
      if (signals.tokenFrequencies.has(tok)) overlap++;
    }
    const baseName = sibling.path.split('/').pop()?.replace(/\.[^.]+$/, '').toLowerCase() || '';
    const directlyImported = baseName.length >= 2 && importsText.includes(baseName);
    const score = Number(
      ((overlap / Math.max(4, siblingTokens.length)) + (directlyImported ? 0.75 : 0.1)).toFixed(3)
    );

    if (score >= RAG_CONFIG.minRelevanceScore) {
      scored.push({
        id: `sibling:${sibling.path}`,
        title: `Related File: ${sibling.path}`,
        source: 'sibling_file',
        score,
        content: sibling.summary.slice(0, 480),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const selected = scored.slice(0, RAG_CONFIG.topK);

  const sections: string[] = [];
  let charBudget = RAG_CONFIG.maxContextChars;

  if (signals.symbols.length > 0 || signals.imports.length > 0) {
    const header = [
      filePath ? `FILE: ${filePath}` : null,
      signals.symbols.length > 0 ? `DECLARED SYMBOLS: ${signals.symbols.slice(0, 15).join(', ')}` : null,
      signals.imports.length > 0 ? `IMPORTS/DEPS (${signals.imports.length}): ${signals.imports.slice(0, 8).join(' | ')}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    if (header.length <= charBudget) {
      sections.push(header);
      charBudget -= header.length;
    }
  }

  for (const item of selected) {
    const block = `- [${item.title}] (relevance=${item.score}): ${item.content}`;
    if (block.length + 1 <= charBudget) {
      sections.push(block);
      charBudget -= block.length + 1;
    }
  }

  return {
    signals,
    items: selected,
    formattedContext: sections.join('\n'),
  };
}

const VALID_TYPES = new Set<string>(Object.values(CommentType));
const VALID_SEVERITIES = new Set<string>(Object.values(Severity));
const SEVERITY_ORDER: Record<string, number> = {
  critical: 0,
  major: 1,
  minor: 2,
  info: 3,
};

/**
 * Grounds and sanitizes raw Gemini JSON output against the actual file line count
 * and DB enum constraints, eliminating out-of-bounds line citations and duplicates.
 */
export function sanitizeAndGroundReview(
  raw: Partial<AIReviewResponse>,
  totalLines: number
): AIReviewResponse {
  const maxLine = Math.max(1, totalLines);
  const rawScore = Number(raw.overall_score);
  const clampedScore = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 70;

  const seen = new Set<string>();
  const normalizedIssues: AIIssue[] = [];

  for (const item of Array.isArray(raw.issues) ? raw.issues : []) {
    if (!item || typeof item.message !== 'string' || !item.message.trim()) continue;

    const rawLine = Number(item.line);
    const groundedLine = Number.isFinite(rawLine)
      ? Math.max(1, Math.min(maxLine, Math.round(rawLine)))
      : 1;

    const type = (VALID_TYPES.has(String(item.type))
      ? item.type
      : CommentType.BEST_PRACTICE) as CommentType;
    const severity = (VALID_SEVERITIES.has(String(item.severity))
      ? item.severity
      : Severity.INFO) as Severity;

    const message = item.message.trim();
    const suggestion =
      typeof item.suggestion === 'string' && item.suggestion.trim()
        ? item.suggestion.trim()
        : 'Refactor this section for improved clarity and safety.';
    const improved_code =
      typeof item.improved_code === 'string' && item.improved_code.trim()
        ? item.improved_code.replace(/^L\d+:\s?/gm, '').trim()
        : undefined;

    const dedupeKey = `${groundedLine}:${type}:${message.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    normalizedIssues.push({
      line: groundedLine,
      type,
      severity,
      message,
      suggestion,
      ...(improved_code ? { improved_code } : {}),
    });
  }

  normalizedIssues.sort((a, b) => {
    const sevDiff = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
    return sevDiff !== 0 ? sevDiff : a.line - b.line;
  });

  const cleanStringList = (list: unknown, fallback: string[]): string[] => {
    if (!Array.isArray(list)) return fallback;
    const items = list
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      .map((s) => s.trim())
      .slice(0, 8);
    return items.length > 0 ? items : fallback;
  };

  return {
    overall_score: clampedScore,
    summary:
      typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary.trim()
        : 'Automated code review completed.',
    issues: normalizedIssues,
    positives: cleanStringList(raw.positives, ['Readable code structure']),
    overall_suggestions: cleanStringList(raw.overall_suggestions, [
      'Continue adding targeted unit tests around critical paths.',
    ]),
  };
}
