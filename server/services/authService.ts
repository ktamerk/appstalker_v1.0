import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { profiles, users } from '../../shared/schema';
import { db } from '../db';
import { ServiceError } from '../lib/serviceError';
import { generateToken } from '../middleware/auth';

type RegisterInput = {
  email: string;
  username: string;
  password: string;
  displayName: string;
};

type LoginInput = {
  email: string;
  password: string;
};

export const registerUser = async ({ email, username, password, displayName }: RegisterInput) => {
  const existingUser = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existingUser.length > 0) {
    throw new ServiceError(400, 'Email already registered');
  }

  const existingUsername = await db.select().from(users).where(eq(users.username, username)).limit(1);
  if (existingUsername.length > 0) {
    throw new ServiceError(400, 'Username already taken');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const [newUser] = await db
    .insert(users)
    .values({
      email,
      username,
      passwordHash,
    })
    .returning();

  await db.insert(profiles).values({
    userId: newUser.id,
    displayName,
    bio: '',
    showApps: true,
    isPrivate: false,
  });

  return {
    message: 'User registered successfully',
    user: {
      id: newUser.id,
      email: newUser.email,
      username: newUser.username,
    },
    token: generateToken(newUser.id),
  };
};

export const loginUser = async ({ email, password }: LoginInput) => {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (!user) {
    throw new ServiceError(401, 'Invalid credentials');
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash);
  if (!validPassword) {
    throw new ServiceError(401, 'Invalid credentials');
  }

  return {
    message: 'Login successful',
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
    },
    token: generateToken(user.id),
  };
};
