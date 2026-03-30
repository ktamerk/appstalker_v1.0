import { and, desc, eq, inArray } from 'drizzle-orm';
import { collectionApps, collections } from '../../shared/schema';
import { db } from '../db';
import { ServiceError } from '../lib/serviceError';

type CollectionAppInput = {
  packageName: string;
  appName: string;
  appIcon?: string | null;
  platform?: string;
  note?: string | null;
};

type CreateCollectionInput = {
  title: string;
  description?: string | null;
  isPublic?: boolean;
  apps?: CollectionAppInput[];
};

type UpdateCollectionInput = {
  title?: string;
  description?: string | null;
  isPublic?: boolean;
};

const attachAppsToCollections = async (rows: Array<typeof collections.$inferSelect>) => {
  if (rows.length === 0) {
    return [];
  }

  const collectionIds = rows.map((row) => row.id);
  const apps = await db
    .select()
    .from(collectionApps)
    .where(inArray(collectionApps.collectionId, collectionIds));

  const appMap = new Map<string, Array<typeof collectionApps.$inferSelect>>();

  apps.forEach((app) => {
    const current = appMap.get(app.collectionId) ?? [];
    current.push(app);
    appMap.set(app.collectionId, current);
  });

  return rows.map((collection) => {
    const collectionAppsForRow = appMap.get(collection.id) ?? [];
    return {
      ...collection,
      apps: collectionAppsForRow,
      appCount: collectionAppsForRow.length,
    };
  });
};

const getOwnedCollection = async (collectionId: string, userId: string) => {
  const collection = await db.query.collections.findFirst({
    where: (table, { eq }) => eq(table.id, collectionId),
  });

  if (!collection) {
    throw new ServiceError(404, 'Collection not found');
  }

  if (collection.userId !== userId) {
    throw new ServiceError(403, 'Not authorized');
  }

  return collection;
};

export const getMyCollections = async (userId: string) => {
  const userCollections = await db
    .select()
    .from(collections)
    .where(eq(collections.userId, userId))
    .orderBy(desc(collections.createdAt));

  return { collections: await attachAppsToCollections(userCollections) };
};

export const getPublicCollectionsByUsername = async (username: string) => {
  const user = await db.query.users.findFirst({
    where: (table, { eq }) => eq(table.username, username),
  });

  if (!user) {
    throw new ServiceError(404, 'User not found');
  }

  const userCollections = await db
    .select()
    .from(collections)
    .where(and(eq(collections.userId, user.id), eq(collections.isPublic, true)))
    .orderBy(desc(collections.createdAt));

  return { collections: await attachAppsToCollections(userCollections) };
};

export const getCollectionById = async (collectionId: string, viewerId?: string | null) => {
  const collection = await db.query.collections.findFirst({
    where: (table, { eq }) => eq(table.id, collectionId),
  });

  if (!collection) {
    throw new ServiceError(404, 'Collection not found');
  }

  if (!collection.isPublic && collection.userId !== viewerId) {
    throw new ServiceError(403, 'Collection is private');
  }

  const apps = await db.select().from(collectionApps).where(eq(collectionApps.collectionId, collectionId));

  return {
    collection: {
      ...collection,
      apps,
      appCount: apps.length,
    },
  };
};

export const createCollection = async (userId: string, input: CreateCollectionInput) => {
  const [newCollection] = await db
    .insert(collections)
    .values({
      userId,
      title: input.title,
      description: input.description,
      isPublic: input.isPublic ?? true,
    })
    .returning();

  if (input.apps && input.apps.length > 0) {
    await db.insert(collectionApps).values(
      input.apps.map((app) => ({
        collectionId: newCollection.id,
        packageName: app.packageName,
        appName: app.appName,
        appIcon: app.appIcon,
        platform: app.platform || 'android',
        note: app.note,
      }))
    );
  }

  return { collection: newCollection };
};

export const updateCollection = async (userId: string, collectionId: string, input: UpdateCollectionInput) => {
  const collection = await getOwnedCollection(collectionId, userId);

  const [updated] = await db
    .update(collections)
    .set({
      title: input.title ?? collection.title,
      description: input.description !== undefined ? input.description : collection.description,
      isPublic: input.isPublic ?? collection.isPublic,
      updatedAt: new Date(),
    })
    .where(eq(collections.id, collectionId))
    .returning();

  return { collection: updated };
};

export const deleteCollection = async (userId: string, collectionId: string) => {
  await getOwnedCollection(collectionId, userId);
  await db.delete(collections).where(eq(collections.id, collectionId));
  return { message: 'Collection deleted' };
};

export const addAppToCollection = async (userId: string, collectionId: string, input: CollectionAppInput) => {
  await getOwnedCollection(collectionId, userId);

  const [newApp] = await db
    .insert(collectionApps)
    .values({
      collectionId,
      packageName: input.packageName,
      appName: input.appName,
      appIcon: input.appIcon,
      platform: input.platform || 'android',
      note: input.note,
    })
    .returning();

  return { app: newApp };
};

export const removeAppFromCollection = async (userId: string, collectionId: string, appId: string) => {
  await getOwnedCollection(collectionId, userId);

  const app = await db.query.collectionApps.findFirst({
    where: (table, { and, eq }) => and(eq(table.id, appId), eq(table.collectionId, collectionId)),
  });

  if (!app) {
    throw new ServiceError(404, 'App not found in this collection');
  }

  await db
    .delete(collectionApps)
    .where(and(eq(collectionApps.id, appId), eq(collectionApps.collectionId, collectionId)));

  return { message: 'App removed from collection' };
};
