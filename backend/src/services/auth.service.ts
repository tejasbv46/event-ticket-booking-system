import { prisma } from '../config/prisma';
import { LoginInput, RegisterInput } from '../schemas/auth.schema';
import { SAFE_USER_SELECT, SafeUser } from '../types/auth.types';
import { ConflictError, UnauthorizedError } from '../utils/errors';
import { signToken } from '../utils/jwt';
import { comparePassword, hashPassword } from '../utils/password';

export interface AuthResult {
  token: string;
  user: SafeUser;
}

/**
 * Registers a new user account. Public registration always assigns the USER role.
 */
export async function registerUser(input: RegisterInput): Promise<SafeUser> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);

  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'USER',
    },
    select: SAFE_USER_SELECT,
  });
}

/**
 * Authenticates a user by email and password and returns a signed JWT + safe user profile.
 */
export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const userRecord = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      ...SAFE_USER_SELECT,
      passwordHash: true,
    },
  });

  if (!userRecord) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isValid = await comparePassword(input.password, userRecord.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const { passwordHash: _omitted, ...safeUser } = userRecord;
  const token = signToken({
    userId: safeUser.id,
    email: safeUser.email,
    role: safeUser.role,
  });

  return { token, user: safeUser };
}
