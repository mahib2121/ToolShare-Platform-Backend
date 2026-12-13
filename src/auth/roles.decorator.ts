import { SetMetadata } from '@nestjs/common';
import { Role } from './role.enum';

export const ROLES_KEY = 'roles';

// @Roles(Role.OWNER) limits a route or controller to those roles.
// With no @Roles, any valid token is accepted.
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
