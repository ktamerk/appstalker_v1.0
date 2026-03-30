import express from 'express';
import { handleRouteError } from '../lib/serviceError';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  createProfileLink,
  deleteProfileLink,
  getLikedProfiles,
  getMyProfile,
  getProfileByUsername,
  getProfileLinks,
  searchProfiles,
  updateMyProfile,
  updateProfileLink,
  uploadAvatar,
} from '../services/profileService';
import {
  profileLinkBodySchema,
  profileLinkParamsSchema,
  searchProfileParamsSchema,
  updateProfileLinkBodySchema,
  updateProfileSchema,
  uploadAvatarSchema,
  usernameParamsSchema,
} from '../validation/profile';

const router = express.Router();

router.get('/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getMyProfile(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get profile error', 'Failed to get profile');
  }
});

router.put('/me', authenticateToken, validateRequest({ body: updateProfileSchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await updateMyProfile(req.userId!, req.body);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Update profile error', 'Failed to update profile');
  }
});

router.post(
  '/upload-avatar',
  authenticateToken,
  validateRequest({ body: uploadAvatarSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await uploadAvatar(req.userId!, req.body.avatar);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Upload avatar error', 'Failed to upload avatar');
    }
  }
);

router.get(
  '/search/:query',
  authenticateToken,
  validateRequest({ params: searchProfileParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await searchProfiles(req.params.query);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Search users error', 'Search failed');
    }
  }
);

router.get('/liked', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getLikedProfiles(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get liked profiles error', 'Failed to get liked profiles');
  }
});

router.get('/links', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getProfileLinks(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get profile links error', 'Failed to load links');
  }
});

router.post('/links', authenticateToken, validateRequest({ body: profileLinkBodySchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await createProfileLink(req.userId!, req.body);
    res.status(201).json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Create profile link error', 'Failed to create link');
  }
});

router.put(
  '/links/:linkId',
  authenticateToken,
  validateRequest({ params: profileLinkParamsSchema, body: updateProfileLinkBodySchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await updateProfileLink(req.userId!, req.params.linkId, req.body);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Update profile link error', 'Failed to update link');
    }
  }
);

router.delete(
  '/links/:linkId',
  authenticateToken,
  validateRequest({ params: profileLinkParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await deleteProfileLink(req.userId!, req.params.linkId);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Delete profile link error', 'Failed to delete link');
    }
  }
);

router.get('/:username', authenticateToken, validateRequest({ params: usernameParamsSchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await getProfileByUsername(req.userId!, req.params.username);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get user profile error', 'Failed to get profile');
  }
});

export default router;
