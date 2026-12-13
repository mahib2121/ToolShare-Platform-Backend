import { Request } from 'express';
import { Role } from './role.enum';

export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
}

export type AuthRequest = Request & { user: JwtPayload };
