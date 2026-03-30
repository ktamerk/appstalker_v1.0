import 'dotenv/config';
import { eq, inArray } from 'drizzle-orm';
import { db } from '../db';
import { notifications, users } from '../../shared/schema';

async function seedNotifications() {
  try {
    const targetUsernames = ['demouser', 'elonmusk', 'taylorswift', 'billgates', 'rihanna'];
    const userRecords = await db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(inArray(users.username, targetUsernames));

    const demoUser = userRecords.find((user) => user.username === 'demouser');
    if (!demoUser) {
      throw new Error('demouser bulunamadı');
    }

    const getUserId = (username: string) => userRecords.find((user) => user.username === username)?.id;

    const payload = [
      {
        userId: demoUser.id,
        type: 'new_follower',
        content: 'elonmusk started following you',
        relatedUserId: getUserId('elonmusk'),
      },
      {
        userId: demoUser.id,
        type: 'new_app',
        content: 'taylorswift installed Spotify',
        relatedUserId: getUserId('taylorswift'),
      },
      {
        userId: demoUser.id,
        type: 'profile_like',
        content: 'billgates liked your profile',
        relatedUserId: getUserId('billgates'),
      },
      {
        userId: demoUser.id,
        type: 'friend_request',
        content: 'rihanna sent you a friend request',
        relatedUserId: getUserId('rihanna'),
      },
    ].filter((notification) => notification.relatedUserId);

    await db.delete(notifications).where(eq(notifications.userId, demoUser.id));
    await db.insert(notifications).values(payload);

    console.log('Dummy notifications inserted for demo user');
    process.exit(0);
  } catch (error) {
    console.error('Failed to seed notifications:', error);
    process.exit(1);
  }
}

seedNotifications();
