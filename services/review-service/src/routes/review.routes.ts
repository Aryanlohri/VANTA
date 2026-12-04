import { Router } from 'express';
import { ReviewController } from '../controllers/review.controller';
import { AnalyticsController } from '../controllers/analytics.controller';
import { isAdmin } from '../middleware/isAdmin.middleware';
import { requireInternalSecret } from '../middleware/internalAuth.middleware';

const router = Router();

// Zero-trust: all review-service routes require gateway/inter-service authentication
router.use(requireInternalSecret);

router.get('/admin/metrics', isAdmin, ReviewController.getAdminMetrics);
router.get('/analytics/dashboard', AnalyticsController.getDashboard);
router.get('/analytics/repos', AnalyticsController.getRepoStats);
router.post('/', ReviewController.create);
router.get('/', ReviewController.list);
router.get('/:id', ReviewController.getById);
router.post('/:id/github', ReviewController.postToGitHub);
router.post('/:id/retry', ReviewController.retryReview);
router.delete('/:id', ReviewController.deleteReview);

export default router;
