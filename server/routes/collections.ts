import express from 'express';
import { handleRouteError } from '../lib/serviceError';
import { authenticateToken, AuthRequest, optionalAuthenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  addAppToCollection,
  createCollection,
  deleteCollection,
  getCollectionById,
  getMyCollections,
  getPublicCollectionsByUsername,
  removeAppFromCollection,
  updateCollection,
} from '../services/collectionsService';
import {
  addCollectionAppBodySchema,
  collectionAppParamsSchema,
  collectionIdParamsSchema,
  collectionUserParamsSchema,
  createCollectionBodySchema,
  updateCollectionBodySchema,
} from '../validation/collections';

const router = express.Router();

router.get('/my', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getMyCollections(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get my collections error', 'Failed to fetch collections');
  }
});

router.get('/user/:username', validateRequest({ params: collectionUserParamsSchema }), async (req, res) => {
  try {
    const payload = await getPublicCollectionsByUsername(req.params.username);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get user collections error', 'Failed to fetch collections');
  }
});

router.get('/:id', optionalAuthenticateToken, validateRequest({ params: collectionIdParamsSchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await getCollectionById(req.params.id, req.userId ?? null);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get collection error', 'Failed to fetch collection');
  }
});

router.post('/', authenticateToken, validateRequest({ body: createCollectionBodySchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await createCollection(req.userId!, req.body);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Create collection error', 'Failed to create collection');
  }
});

router.put(
  '/:id',
  authenticateToken,
  validateRequest({ params: collectionIdParamsSchema, body: updateCollectionBodySchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await updateCollection(req.userId!, req.params.id, req.body);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Update collection error', 'Failed to update collection');
    }
  }
);

router.delete('/:id', authenticateToken, validateRequest({ params: collectionIdParamsSchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await deleteCollection(req.userId!, req.params.id);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Delete collection error', 'Failed to delete collection');
  }
});

router.post(
  '/:id/apps',
  authenticateToken,
  validateRequest({ params: collectionIdParamsSchema, body: addCollectionAppBodySchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await addAppToCollection(req.userId!, req.params.id, req.body);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Add app to collection error', 'Failed to add app');
    }
  }
);

router.delete(
  '/:id/apps/:appId',
  authenticateToken,
  validateRequest({ params: collectionAppParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await removeAppFromCollection(req.userId!, req.params.id, req.params.appId);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Remove app from collection error', 'Failed to remove app');
    }
  }
);

export default router;
