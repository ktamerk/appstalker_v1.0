import express from 'express';
import { handleRouteError } from '../lib/serviceError';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  followUser,
  getDiscoverUsers,
  getFollowers,
  getFollowing,
  getFollowingFeed,
  getFriendRequests,
  getPersonalizedDiscoverUsers,
  getSimilarUsers,
  likeProfile,
  sendFriendRequest,
  unfollowUser,
  unlikeProfile,
  updateFriendRequest,
} from '../services/socialService';
import {
  discoverQuerySchema,
  followingFeedQuerySchema,
  friendRequestStatusBodySchema,
  profileIdParamsSchema,
  requestIdParamsSchema,
  socialUsernameQuerySchema,
  userIdParamsSchema,
} from '../validation/social';

const router = express.Router();

router.post('/follow/:userId', authenticateToken, validateRequest({ params: userIdParamsSchema }), async (req: AuthRequest, res) => {
  try {
    const result = await followUser(req.userId!, req.params.userId);
    res.status(result.statusCode).json(result.payload);
  } catch (error) {
    return handleRouteError(res, error, 'Follow error', 'Failed to follow user');
  }
});

router.delete('/follow/:userId', authenticateToken, validateRequest({ params: userIdParamsSchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await unfollowUser(req.userId!, req.params.userId);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Unfollow error', 'Failed to unfollow user');
  }
});

router.get('/followers', authenticateToken, validateRequest({ query: socialUsernameQuerySchema }), async (req: AuthRequest, res) => {
  try {
    const usernameParam = typeof req.query.username === 'string' ? req.query.username : undefined;
    const payload = await getFollowers(req.userId!, usernameParam);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get followers error', 'Failed to get followers');
  }
});

router.get('/following', authenticateToken, validateRequest({ query: socialUsernameQuerySchema }), async (req: AuthRequest, res) => {
  try {
    const usernameParam = typeof req.query.username === 'string' ? req.query.username : undefined;
    const payload = await getFollowing(req.userId!, usernameParam);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get following error', 'Failed to get following');
  }
});

router.get('/feed/following', authenticateToken, validateRequest({ query: followingFeedQuerySchema }), async (req: AuthRequest, res) => {
  try {
    const suggestionLimit = typeof req.query.suggestions === 'number' ? req.query.suggestions : 6;
    const payload = await getFollowingFeed(req.userId!, suggestionLimit);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Following feed error', 'Failed to load following feed');
  }
});

router.post(
  '/friend-request/:userId',
  authenticateToken,
  validateRequest({ params: userIdParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await sendFriendRequest(req.userId!, req.params.userId);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Send friend request error', 'Failed to send friend request');
    }
  }
);

router.put(
  '/friend-request/:requestId',
  authenticateToken,
  validateRequest({ params: requestIdParamsSchema, body: friendRequestStatusBodySchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await updateFriendRequest(req.userId!, req.params.requestId, req.body.status);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Update friend request error', 'Failed to update friend request');
    }
  }
);

router.get('/friend-requests', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getFriendRequests(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get friend requests error', 'Failed to get friend requests');
  }
});

router.post('/like/:profileId', authenticateToken, validateRequest({ params: profileIdParamsSchema }), async (req: AuthRequest, res) => {
  try {
    const payload = await likeProfile(req.userId!, req.params.profileId);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Like profile error', 'Failed to like profile');
  }
});

router.delete(
  '/like/:profileId',
  authenticateToken,
  validateRequest({ params: profileIdParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await unlikeProfile(req.userId!, req.params.profileId);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Unlike profile error', 'Failed to unlike profile');
    }
  }
);

router.get('/discover', authenticateToken, validateRequest({ query: discoverQuerySchema }), async (req: AuthRequest, res) => {
  try {
    const limit = typeof req.query.limit === 'number' ? req.query.limit : 50;
    const payload = await getDiscoverUsers(req.userId!, limit);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Discover people error', 'Failed to load discover list');
  }
});

router.get('/discover/personalized', authenticateToken, validateRequest({ query: discoverQuerySchema }), async (req: AuthRequest, res) => {
  try {
    const limit = typeof req.query.limit === 'number' ? req.query.limit : 30;
    const payload = await getPersonalizedDiscoverUsers(req.userId!, limit);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Personalized discover error', 'Failed to load personalized discover');
  }
});

router.get('/similar', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getSimilarUsers(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get similar users error', 'Failed to load similar users');
  }
});

export default router;
