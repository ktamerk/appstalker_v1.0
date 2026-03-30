import express from 'express';
import { handleRouteError } from '../lib/serviceError';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  getNotificationHighlights,
  getNotificationsForUser,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../services/notificationService';
import { notificationIdParamsSchema } from '../validation/notifications';

const router = express.Router();

router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getNotificationsForUser(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get notifications error', 'Failed to get notifications');
  }
});

router.get('/highlights', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await getNotificationHighlights(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Get highlights error', 'Failed to load highlights');
  }
});

router.put(
  '/:notificationId/read',
  authenticateToken,
  validateRequest({ params: notificationIdParamsSchema }),
  async (req: AuthRequest, res) => {
    try {
      const payload = await markNotificationAsRead(req.userId!, req.params.notificationId);
      res.json(payload);
    } catch (error) {
      return handleRouteError(res, error, 'Mark notification as read error', 'Failed to mark notification as read');
    }
  }
);

router.put('/read-all', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const payload = await markAllNotificationsAsRead(req.userId!);
    res.json(payload);
  } catch (error) {
    return handleRouteError(res, error, 'Mark all as read error', 'Failed to mark all as read');
  }
});

export default router;
