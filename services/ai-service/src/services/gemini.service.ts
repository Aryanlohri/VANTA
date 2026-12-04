import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import IORedis from 'ioredis';
import { createLogger, buildRedisOptions } from '@aicr/shared';
import type { AIReviewResponse, RelatedFileContext } from '@aicr/shared';
import { buildReviewPrompt, REVIEW_SYSTEM_INSTRUCTION } from '../prompts/base';
import { JAVASCRIPT_HINTS } from '../prompts/javascript';
import { TYPESCRIPT_HINTS } from '../prompts/typescript';
import { PYTHON_HINTS } from '../prompts/python';
import { JAVA_HINTS } from '../prompts/java';
import { GO_HINTS } from '../prompts/go';
import { RUST_HINTS } from '../prompts/rust';
import { GENERAL_HINTS } from '../prompts/general';
import {
  GEMINI_CONFIG,
  RAG_CONFIG,
  chunkCodeWithOverlap,
  formatLineNumberedCode,
  resolveGenerationTemperature,
  retrieveRagContext,
  sanitizeAndGroundReview,
} from './rag.service';

const logger = createLogger('ai-service:gemini');
const redisPubCfg = buildRedisOptions(process.env.REDIS_URL || 'redis://localhost:6379');
const redisPub = new IORedis(redisPubCfg.url, redisPubCfg.options);
redisPub.on('error', (err) => {
  logger.error({ err: err.message }, 'Redis publisher error in ai-service');
});

const LANGUAGE_HINTS: Record<string, string> = {
  javascript: JAVASCRIPT_HINTS,
  typescript: TYPESCRIPT_HINTS,
  python: PYTHON_HINTS,
  java: JAVA_HINTS,
  go: GO_HINTS,
  rust: RUST_HINTS,
};

function getLanguageHints(language: string | null): string {
  if (!language) return GENERAL_HINTS;
  return LANGUAGE_HINTS[language.toLowerCase()] || GENERAL_HINTS;
}

/** Mock AI response for development without API key */
function generateMockResponse(code: string, language: string | null): AIReviewResponse {
  const lineCount = code.split(/\r?\n/).length;

  return sanitizeAndGroundReview(
    {
      overall_score: 78,
      summary: `[MOCK] Code review completed for ${language || 'unknown'} file (${lineCount} lines).`,
      issues: [
        {
          line: Math.min(3, lineCount),
          type: 'style' as AIReviewResponse['issues'][number]['type'],
          severity: 'minor' as AIReviewResponse['issues'][number]['severity'],
          message: 'Consider using more descriptive identifier names for clarity',
          suggestion: 'Rename short abbreviations to domain-specific identifiers',
          improved_code: '// Use descriptive names like `userCount` instead of `n`',
        },
      ],
      positives: [
        'Clean overall control flow and indentation',
      ],
      overall_suggestions: [
        'Add boundary validation and targeted unit tests for core paths',
      ],
    },
    lineCount
  );
}

// Structured JSON output schema enforced by Gemini
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const responseSchema: any = {
  type: SchemaType.OBJECT,
  properties: {
    overall_score: { type: SchemaType.NUMBER },
    summary: { type: SchemaType.STRING },
    issues: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          line: { type: SchemaType.NUMBER },
          type: { type: SchemaType.STRING },
          severity: { type: SchemaType.STRING },
          message: { type: SchemaType.STRING },
          suggestion: { type: SchemaType.STRING },
          improved_code: { type: SchemaType.STRING },
        },
        required: ['line', 'type', 'severity', 'message', 'suggestion'],
      },
    },
    positives: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    overall_suggestions: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
  },
  required: ['overall_score', 'summary', 'issues', 'positives', 'overall_suggestions'],
};

export interface ReviewCodeOptions {
  code: string;
  language: string | null;
  mode?: string;
  reviewId?: string;
  customInstructions?: string;
  filePath?: string;
  relatedFiles?: RelatedFileContext[];
}

export const GeminiService = {
  async reviewCode(
    codeOrOptions: string | ReviewCodeOptions,
    languageArg?: string | null,
    modeArg?: string,
    reviewIdArg?: string,
    customInstructionsArg?: string
  ): Promise<AIReviewResponse> {
    const opts: ReviewCodeOptions =
      typeof codeOrOptions === 'string'
        ? {
            code: codeOrOptions,
            language: languageArg ?? null,
            mode: modeArg,
            reviewId: reviewIdArg,
            customInstructions: customInstructionsArg,
          }
        : codeOrOptions;

    const { code, language, mode, reviewId, customInstructions, filePath, relatedFiles } = opts;

    if (process.env.AI_MOCK_MODE === 'true') {
      logger.info('Using mock AI response (AI_MOCK_MODE=true)');
      await new Promise((r) => setTimeout(r, 600));
      return generateMockResponse(code, language);
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY not configured in environment');

    if (!apiKey.startsWith('AIza')) {
      logger.warn('GEMINI_API_KEY does not appear to be a valid Google AI Studio key (should start with AIza)');
    }

    const modelName = GEMINI_CONFIG.defaultModel;
    const temperature = resolveGenerationTemperature(mode);

    try {
      const hints = getLanguageHints(language);
      const chunks = chunkCodeWithOverlap(code);
      const rag = retrieveRagContext({ code, language, mode, filePath, relatedFiles });
      const { formatted: numberedCode, totalLines, truncated } = formatLineNumberedCode(
        code,
        1,
        RAG_CONFIG.maxCodeChars
      );

      const prompt = buildReviewPrompt({
        language,
        numberedCode,
        filePath,
        truncated,
        languageHints: hints,
        ragContext: rag.formattedContext,
        mode,
        customInstructions,
      });

      logger.info(
        {
          modelName,
          temperature,
          topP: GEMINI_CONFIG.topP,
          topK: GEMINI_CONFIG.topK,
          ragItems: rag.items.length,
          chunks: chunks.length,
          totalLines,
        },
        'Calling Gemini API with refined RAG context'
      );

      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: REVIEW_SYSTEM_INSTRUCTION,
        generationConfig: {
          temperature,
          topP: GEMINI_CONFIG.topP,
          topK: GEMINI_CONFIG.topK,
          maxOutputTokens: GEMINI_CONFIG.maxOutputTokens,
          responseMimeType: 'application/json',
          responseSchema,
        },
      });

      const resultStream = await model.generateContentStream(prompt);

      let fullText = '';
      for await (const chunk of resultStream.stream) {
        const chunkText = chunk.text();
        fullText += chunkText;
        if (reviewId) {
          redisPub
            .publish(`review:${reviewId}:stream`, chunkText)
            .catch((err: unknown) => logger.error({ err }, 'Failed to publish stream chunk'));
        }
      }

      const rawParsed: Partial<AIReviewResponse> = JSON.parse(fullText);
      const grounded = sanitizeAndGroundReview(rawParsed, totalLines);

      logger.info(
        {
          score: grounded.overall_score,
          issues: grounded.issues.length,
        },
        'Gemini review completed and grounded successfully'
      );

      return grounded;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.error({ err: msg }, 'Gemini AI Studio Error');
      throw new Error(`AI Review failed: ${msg}`);
    }
  },
};
