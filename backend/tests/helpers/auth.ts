import { Role } from '@prisma/client';
import { prisma } from '../../src/config/prisma';
import { signToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';

export async function createTestUserWithToken(
  role: Role = 'USER',
  email = role === 'ADMIN' ? 'admin@test.local' : 'user@test.local',
  name = role === 'ADMIN' ? 'Test Admin' : 'Test User'
) {
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword('Password123!'),
      role,
    },
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
}
