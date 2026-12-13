import { ForbiddenException } from '@nestjs/common';
import { JwtPayload } from './jwt-payload';
import { Role } from './role.enum';

// Throws unless the id in the URL belongs to the logged-in user.
// Admins pass when allowAdmin is set.
export function assertSelf(
  id: number,
  user: JwtPayload,
  allowAdmin = false,
): void {
  if (allowAdmin && user.role === Role.ADMIN) return;
  if (user.sub !== id) {
    throw new ForbiddenException('You can only access your own account');
  }
}
