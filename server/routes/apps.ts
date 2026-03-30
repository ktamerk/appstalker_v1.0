import express from 'express';
import { handleRouteError } from '../lib/serviceError';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  bulkUpdateAppVisibility,
  createAppComment,
  getFeaturedCatalogApps,
  getAppCatalogDetails,
  getAppComments,
  getMyApps,
  getRecommendedApps,
  getTrendingAppsPayload,
  likeAppComment,
  searchCatalogApps,
  searchApps,
  searchUsersByApp,
  syncInstalledApps,
  unlikeAppComment,
  updateAppVisibility,
} from '../services/appsService';
import {
  bulkVisibilityBodySchema,
  catalogFeaturedQuerySchema,
  catalogSearchQuerySchema,
  commentParamsSchema,
  commentsQuerySchema,
  createCommentBodySchema,
  packageNameParamsSchema,
  searchAppsQuerySchema,
  searchUsersByAppParamsSchema,
  searchUsersByAppQuerySchema,
  selectAppsBodySchema,
  syncAppsBodySchema,
  trendingQuerySchema,
  visibilityBodySchema,
  visibilityParamsSchema,
} from '../validation/apps';

const router = express.Router();

router.post('/sync', authenticateToken, validateRequest({ body: syncAppsBodySchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await syncInstalledApps(req.userId!, req.body.apps);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Sync apps error', 'Failed to sync apps');
  }
});

router.post('/selection', authenticateToken, validateRequest({ body: selectAppsBodySchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await syncInstalledApps(req.userId!, req.body.apps);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Select apps error', 'Failed to save selected apps');
  }
});

router.get('/recommended', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getRecommendedApps(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get recommended apps error', 'Failed to load recommendations');
  }
});

router.get(
  '/catalog/featured',
  authenticateToken,
  validateRequest({ query: catalogFeaturedQuerySchema }),
  async (req: AuthRequest, res) => {
    try {
      const limit = typeof req.query.limit === 'number' ? req.query.limit : 8;
      const payload = await getFeaturedCatalogApps(req.userId!, limit);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Get featured catalog error', 'Failed to load featured apps');
    }
  }
);

router.get(
  '/catalog/search',
  authenticateToken,
  validateRequest({ query: catalogSearchQuerySchema }),
  async (req: AuthRequest, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const limit = typeof req.query.limit === 'number' ? req.query.limit : 24;
      const payload = await searchCatalogApps(q, limit, req.userId!);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Search catalog error', 'Failed to search catalog');
    }
  }
);

router.get(
  '/catalog/:packageName',
  authenticateToken,
  validateRequest({ params: packageNameParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await getAppCatalogDetails(req.params.packageName, req.userId!);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Get app detail error', 'Failed to load app details');
    }
  }
);

router.get(
  '/catalog/:packageName/comments',
  authenticateToken,
  validateRequest({ params: packageNameParamsSchema, query: commentsQuerySchema }),
  async (req: AuthRequest, res) => {
    try {
      const limit = typeof req.query.limit === 'number' ? req.query.limit : 50;
      const payload = await getAppComments(req.params.packageName, req.userId!, limit);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Get app comments error', 'Failed to load comments');
    }
  }
);

router.post(
  '/catalog/:packageName/comments',
  authenticateToken,
  validateRequest({ params: packageNameParamsSchema, body: createCommentBodySchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await createAppComment(req.params.packageName, req.userId!, req.body);
      res.status(201).json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Create app comment error', 'Failed to add comment');
    }
  }
);

router.post(
  '/catalog/:packageName/comments/:commentId/like',
  authenticateToken,
  validateRequest({ params: commentParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await likeAppComment(req.params.packageName, req.params.commentId, req.userId!);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Like comment error', 'Failed to like comment');
    }
  }
);

router.delete(
  '/catalog/:packageName/comments/:commentId/like',
  authenticateToken,
  validateRequest({ params: commentParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await unlikeAppComment(req.params.packageName, req.params.commentId, req.userId!);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Unlike comment error', 'Failed to remove like');
    }
  }
);

router.get('/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getMyApps(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get apps error', 'Failed to get apps');
  }
});

router.put(
  '/:appId/visibility',
  authenticateToken,
  validateRequest({ params: visibilityParamsSchema, body: visibilityBodySchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await updateAppVisibility(req.userId!, req.params.appId, req.body.isVisible);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Update app visibility error', 'Failed to update app visibility');
    }
  }
);

router.post(
  '/visibility/bulk',
  authenticateToken,
  validateRequest({ body: bulkVisibilityBodySchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await bulkUpdateAppVisibility(req.userId!, req.body.updates);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Bulk update app visibility error', 'Failed to update apps visibility');
    }
  }
);

router.get('/trending', validateRequest({ query: trendingQuerySchema }), async (req, res) => {
  try {
    const limit = typeof req.query.limit === 'number' ? req.query.limit : 50;
    const payload = await getTrendingAppsPayload(limit);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get trending apps error', 'Failed to get trending apps');
  }
});

router.get(
  '/search/:packageName/users',
  validateRequest({ params: searchUsersByAppParamsSchema, query: searchUsersByAppQuerySchema }),
  async (req, res) => {
    try {
      const limit = typeof req.query.limit === 'number' ? req.query.limit : 20;
      const payload = await searchUsersByApp(req.params.packageName, limit);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Search users by app error', 'Failed to search users');
    }
  }
);

router.get('/search', authenticateToken, validateRequest({ query: searchAppsQuerySchema }), async (req: AuthRequest, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const limit = typeof req.query.limit === 'number' ? req.query.limit : 30;
    const payload = await searchApps(q, limit, req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'App search error', 'Failed to search apps');
  }
});

export default router;
