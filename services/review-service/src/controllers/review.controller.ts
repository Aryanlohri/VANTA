import { Request, Response, NextFunction } from 'express';
import axios from 'axios';
import {
  createLogger,
  AppError,
  ValidationError,
  NotFoundError,
  ReviewStatus,
  ERROR_CODES,
  MAX_FILES_PER_REVIEW,
  MAX_FILE_SIZE,
  MAX_LINES_PER_FILE,
  SERVICE_PORTS,
  getInternalServiceSecret,
  isValidUuid,
  isValidReviewMode,
  isSafeRepoFilePath,
} from '@aicr/shared';
import type { RelatedFileContext } from '@aicr/shared';
import { ReviewModel } from '../models/review.model';
import { ReviewProducer } from '../queue/review.producer';

function buildRelatedFileContexts(
  files: Array<{ path?: string; file_path?: string; content: string; language?: string | null }>,
  currentPath: string
): RelatedFileContext[] {
  const contexts: RelatedFileContext[] = [];
  for (const f of files) {
    const p = f.path || f.file_path || '';
    if (!p || p === currentPath || !f.content) continue;
    const summaryLines = f.content
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) =>
        /^(?:export\s|import\s|from\s+\S+\s+import|function\s|class\s|interface\s|type\s|def\s|fn\s|func\s)/.test(l)
      )
      .slice(0, 10);
    const summary = (summaryLines.length > 0 ? summaryLines.join(' ; ') : f.content.slice(0, 260)).slice(0, 380);
    contexts.push({ path: p, language: f.language || null, summary });
    if (contexts.length >= 8) break;
  }
  return contexts;
}

const logger = createLogger('review-service:controller');

const AUTH_SERVICE_URL =
  process.env.AUTH_SERVICE_URL || `http://localhost:${SERVICE_PORTS.AUTH_SERVICE}`;

const REPOSITORY_SERVICE_URL =
  process.env.REPOSITORY_SERVICE_URL || `http://localhost:${SERVICE_PORTS.REPO_SERVICE}`;

async function verifyRepositoryOwnership(repoId: string, userId: string): Promise<void> {
  try {
    await axios.get(`${REPOSITORY_SERVICE_URL}/repos/${repoId}`, {
      timeout: 5000,
      headers: {
        'x-user-id': userId,
        'x-internal-secret': getInternalServiceSecret(),
      },
    });
  } catch (err: any) {
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      throw new NotFoundError('Repository', repoId);
    }
    logger.error({ err: err.message, repoId, userId }, 'Failed to verify repository ownership');
    throw new AppError(
      'Unable to verify repository ownership. Please try again.',
      503,
      ERROR_CODES.SERVICE_UNAVAILABLE
    );
  }
}

async function checkAndIncrementUsage(userId: string): Promise<{
  allowed: boolean;
  used: number;
  limit: number;
}> {
  try {
    const res = await axios.post(
      `${AUTH_SERVICE_URL}/payment/usage/increment`,
      { userId },
      {
        timeout: 5000,
        headers: { 'x-internal-secret': getInternalServiceSecret() },
      }
    );
    return res.data.data;
  } catch (err: any) {
    logger.error({ err: err.message }, 'Failed to check subscription usage');
    // Fail closed — if we can't verify the limit, reject the request
    throw new AppError(
      'Unable to verify subscription limits. Please try again.',
      503,
      ERROR_CODES.INTERNAL_ERROR
    );
  }
}

export const ReviewController = {
  /**
   * POST /reviews
   * Create a new code review.
   *
   * SECURITY:
   *   - Subscription limit is checked AND incremented atomically before any
   *     DB write or queue job is created. This prevents limit bypass via
   *     concurrent requests.
   *   - Fails closed if the subscription service is unavailable.
   */
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.headers['x-user-id'] as string;
      if (!userId) throw new AppError('User ID required', 401, ERROR_CODES.UNAUTHORIZED);

      const { repo_id, title, mode, files, pull_request_number, commit_sha } = req.body;
      if (!repo_id || !title || !files || !Array.isArray(files) || files.length === 0) {
        throw new ValidationError('Required: repo_id, title, files[]');
      }
      if (!isValidUuid(repo_id)) {
        throw new ValidationError('Invalid repo_id format');
      }
      if (typeof title !== 'string' || title.trim().length === 0 || title.length > 500) {
        throw new ValidationError('Title must be a non-empty string under 500 characters');
      }
      if (mode !== undefined && !isValidReviewMode(mode)) {
        throw new ValidationError('Invalid review mode. Allowed: standard, security, performance, style');
      }
      if (files.length > MAX_FILES_PER_REVIEW) {
        throw new ValidationError(`Maximum ${MAX_FILES_PER_REVIEW} files per review`);
      }

      for (const file of files) {
        if (!file || typeof file !== 'object') {
          throw new ValidationError('Each file entry must be an object');
        }
        if (!isSafeRepoFilePath(file.path)) {
          throw new ValidationError('Invalid file path in files[]');
        }
        if (typeof file.content !== 'string' || file.content.length === 0) {
          throw new ValidationError(`File '${file.path}' must have non-empty string content`);
        }
        if (Buffer.byteLength(file.content, 'utf8') > MAX_FILE_SIZE) {
          throw new ValidationError(`File '${file.path}' exceeds maximum allowed size (${MAX_FILE_SIZE} bytes)`);
        }
        if (file.content.split('\n').length > MAX_LINES_PER_FILE) {
          throw new ValidationError(`File '${file.path}' exceeds maximum ${MAX_LINES_PER_FILE} lines`);
        }
      }

      // Enforce repository ownership before deducting quota or queuing AI work
      await verifyRepositoryOwnership(repo_id, userId);

      // ── Subscription limit gate (atomic — prevents race conditions) ───────
      // Admins are exempt — they have unrestricted review creation.
      const userRole = req.headers['x-user-role'] as string;
      if (userRole !== 'admin') {
        const usageCheck = await checkAndIncrementUsage(userId);

        if (!usageCheck.allowed) {
          logger.warn(
            { userId, used: usageCheck.used, limit: usageCheck.limit },
            'Review creation rejected — subscription limit reached'
          );
          return res.status(429).json({
            success: false,
            error: {
              code: 'USAGE_LIMIT_EXCEEDED',
              message: `Quota exhausted. You have used ${usageCheck.used} of ${usageCheck.limit} reviews in this billing period.`,
            },
          });
        }
      }
      // ─────────────────────────────────────────────────────────────────────

      // Create review record
      const review = await ReviewModel.create({
        repo_id,
        user_id: userId,
        title,
        mode: mode || 'standard',
        pull_request_number,
        commit_sha,
      });

      // Add files and enqueue AI jobs
      for (const file of files) {
        const reviewFile = await ReviewModel.addFile({
          review_id: review.id,
          file_path: file.path,
          content: file.content,
          language: file.language || null,
        });

        await ReviewProducer.enqueueFileReview({
          reviewId: review.id,
          fileId: reviewFile.id,
          filePath: file.path,
          content: file.content,
          language: file.language || null,
          mode: mode || 'standard',
          relatedFiles: buildRelatedFileContexts(files, file.path),
        });
      }

      await ReviewModel.updateStatus(review.id, ReviewStatus.PROCESSING);
      logger.info(
        { reviewId: review.id, fileCount: files.length, userId },
        'Review submitted'
      );

      res.status(201).json({ success: true, data: { ...review, status: 'processing' } });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /reviews
   * List reviews for the authenticated user.
   */
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.headers['x-user-id'] as string;
      if (!userId) throw new AppError('User ID required', 401, ERROR_CODES.UNAUTHORIZED);

      const rawPage = Number(req.query.page);
      const rawLimit = Number(req.query.limit);
      const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
      const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 50) : 20;
      const offset = (page - 1) * limit;

      const [reviews, total] = await Promise.all([
        ReviewModel.findByUserId(userId, limit, offset),
        ReviewModel.countByUserId(userId),
      ]);

      res.json({
        success: true,
        data: reviews,
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /reviews/:id
   * Get a single review by ID.
   * FIXED: Ownership enforced — users can only fetch their own reviews.
   */
  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.headers['x-user-id'] as string;
      if (!userId) throw new AppError('User ID required', 401, ERROR_CODES.UNAUTHORIZED);

      const id = req.params.id as string;
      if (!isValidUuid(id)) throw new ValidationError('Invalid review ID format');

      const review = await ReviewModel.getFullReview(id);

      if (!review) throw new NotFoundError('Review', id);

      // Ownership check — return 404 rather than 403 to avoid confirming existence
      if (review.user_id !== userId) {
        throw new NotFoundError('Review', id);
      }

      res.json({ success: true, data: review });
    } catch (error) {
      next(error);
    }
  },

  /**
   * DELETE /reviews/:id
   * Delete a review.
   * Ownership is enforced at the DB layer (WHERE id AND user_id).
   */
  async deleteReview(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.headers['x-user-id'] as string;
      if (!userId) throw new AppError('User ID required', 401, ERROR_CODES.UNAUTHORIZED);

      const id = req.params.id as string;
      if (!isValidUuid(id)) throw new ValidationError('Invalid review ID format');
      const deleted = await ReviewModel.deleteReview(id, userId);
      if (!deleted) throw new NotFoundError('Review', id);

      res.json({ success: true, data: { message: 'Review deleted' } });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /reviews/:id/github
   * Manually post a completed review to GitHub as a PR comment.
   */
  async postToGitHub(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.headers['x-user-id'] as string;
      if (!userId) throw new AppError('User ID required', 401, ERROR_CODES.UNAUTHORIZED);

      const id = req.params.id as string;
      if (!isValidUuid(id)) throw new ValidationError('Invalid review ID format');
      const fullReview = await ReviewModel.getFullReview(id);

      if (!fullReview || fullReview.user_id !== userId) {
        throw new NotFoundError('Review', id);
      }

      if (fullReview.status !== ReviewStatus.COMPLETED) {
        throw new ValidationError('Review must be completed before posting to GitHub');
      }

      if (!fullReview.pull_request_number || !fullReview.commit_sha) {
        throw new ValidationError('Review is not associated with a Pull Request');
      }

      const allComments = fullReview.files.flatMap((f) => f.comments || []);
      
      const githubComments = allComments.map((c: any) => {
        const file = fullReview.files.find((f: any) => f.id === c.review_file_id);
        return {
          path: file?.file_path,
          line: c.line_number,
          body: `**[${c.severity.toUpperCase()}] ${c.type}**\n${c.message}\n\n${
            c.suggestion ? `*Suggestion:*\n${c.suggestion}\n` : ''
          }${
            c.improved_code ? `\n\`\`\`${file?.language || ''}\n${c.improved_code}\n\`\`\`` : ''
          }`,
        };
      });

      const REPOSITORY_SERVICE_URL = process.env.REPOSITORY_SERVICE_URL || `http://localhost:${SERVICE_PORTS.REPO_SERVICE}`;

      const response = await axios.post(
        `${REPOSITORY_SERVICE_URL}/repos/${fullReview.repo_id}/reviews`,
        {
          prNumber: fullReview.pull_request_number,
          commitSha: fullReview.commit_sha,
          comments: githubComments,
        },
        {
          timeout: 15000,
          headers: {
            'x-user-id': userId,
            'x-internal-secret': getInternalServiceSecret(),
          },
        }
      );

      logger.info({ reviewId: id }, 'Successfully posted PR review to GitHub manually');
      res.json({ success: true, data: response.data });
    } catch (error: any) {
      logger.error({ err: error.response?.data || error.message }, 'Failed to post manual review to GitHub');
      next(error);
    }
  },

  /**
   * GET /reviews/admin/metrics
   * Returns review platform metrics.
   * Protected: requires admin role.
   */
  async getAdminMetrics(req: Request, res: Response, next: NextFunction) {
    try {
      const db = require('../config/database').getDb();
      
      const totalReviews = await db('reviews.reviews').count('id as count').first();
      const recentReviews = await db('reviews.reviews')
        .where('created_at', '>=', db.raw("now() - interval '24 hours'"))
        .count('id as count')
        .first();

      res.json({
        success: true,
        data: {
          totalReviews: parseInt(totalReviews.count, 10),
          recentReviews: parseInt(recentReviews.count, 10),
        }
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /reviews/:id/retry
   * Retry a failed review.
   */
  async retryReview(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.headers['x-user-id'] as string;
      if (!userId) throw new AppError('User ID required', 401, ERROR_CODES.UNAUTHORIZED);

      const id = req.params.id as string;
      if (!isValidUuid(id)) throw new ValidationError('Invalid review ID format');
      const fullReview = await ReviewModel.getFullReview(id);

      if (!fullReview || fullReview.user_id !== userId) {
        throw new NotFoundError('Review', id);
      }

      if (fullReview.status !== ReviewStatus.FAILED) {
        throw new ValidationError('Only failed reviews can be retried');
      }

      // Reset review status to processing
      await ReviewModel.updateStatus(id, ReviewStatus.PROCESSING);

      // Re-enqueue all files
      for (const file of fullReview.files) {
        await ReviewProducer.enqueueFileReview({
          reviewId: fullReview.id,
          fileId: file.id,
          filePath: file.file_path,
          content: file.content,
          language: file.language || null,
          mode: fullReview.mode || 'standard',
          relatedFiles: buildRelatedFileContexts(fullReview.files, file.file_path),
        });
      }

      logger.info({ reviewId: id, userId }, 'Review retried successfully');
      res.json({ success: true, data: { ...fullReview, status: 'processing' } });
    } catch (error) {
      next(error);
    }
  }
};
