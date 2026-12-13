import {
  Controller,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { JwtRolesGuard } from './jwt-roles.guard';
import { Roles } from './roles.decorator';
import { Role } from './role.enum';
import { assertSelf } from './assert-self';
import { ToolDTO } from '../owner/dto/tool.dto';

const jwt = new JwtService({ secret: 'test-secret' });
const guard = new JwtRolesGuard(jwt, new Reflector());

@Controller()
class OwnerOnly {
  @Roles(Role.OWNER)
  handler() {}
}

@Controller()
class AnyUser {
  handler() {}
}

function contextFor(
  cls: { prototype: { handler: () => void } },
  token?: string,
) {
  const request: Record<string, unknown> = {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  };
  return {
    request,
    ctx: {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => cls.prototype.handler,
      getClass: () => cls,
    } as unknown as ExecutionContext,
  };
}

describe('JwtRolesGuard', () => {
  const sign = (role: Role, sub = 1) => jwt.sign({ sub, email: 'a@b.c', role });

  it('rejects a request with no token', async () => {
    await expect(guard.canActivate(contextFor(OwnerOnly).ctx)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a token signed with another secret', async () => {
    const forged = new JwtService({ secret: 'other' }).sign({
      sub: 1,
      email: 'a@b.c',
      role: Role.OWNER,
    });
    await expect(
      guard.canActivate(contextFor(OwnerOnly, forged).ctx),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects old owner tokens that carried email/password and no sub', async () => {
    const old = jwt.sign({ email: 'a@b.c', password: 'secret' });
    await expect(
      guard.canActivate(contextFor(OwnerOnly, old).ctx),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('blocks a renter from an owner-only route', async () => {
    await expect(
      guard.canActivate(contextFor(OwnerOnly, sign(Role.RENTER)).ctx),
    ).rejects.toThrow(ForbiddenException);
  });

  it('lets an owner in and attaches the payload', async () => {
    const { ctx, request } = contextFor(OwnerOnly, sign(Role.OWNER, 7));
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toMatchObject({ sub: 7, role: Role.OWNER });
  });

  it('accepts any role when the route has no @Roles', async () => {
    await expect(
      guard.canActivate(contextFor(AnyUser, sign(Role.RENTER)).ctx),
    ).resolves.toBe(true);
  });
});

describe('assertSelf', () => {
  const owner = { sub: 3, email: 'a@b.c', role: Role.OWNER };
  const admin = { sub: 1, email: 'x@y.z', role: Role.ADMIN };

  it('allows your own id and blocks anyone else', () => {
    expect(() => assertSelf(3, owner)).not.toThrow();
    expect(() => assertSelf(4, owner)).toThrow(ForbiddenException);
  });

  it('lets admins through only when allowed', () => {
    expect(() => assertSelf(4, admin)).toThrow(ForbiddenException);
    expect(() => assertSelf(4, admin, true)).not.toThrow();
  });
});

describe('ToolDTO with whitelist', () => {
  it('keeps tool fields, converts form strings, drops status/owner/id', async () => {
    const dto = plainToInstance(ToolDTO, {
      tool_name: 'Drill',
      description: 'Cordless',
      brand: 'Bosch',
      condition: 'good',
      rental_price_per_day: '150',
      location: 'Dhaka',
      category_id: '2',
      status: 'approved',
      owner: { id: 99 },
      id: 5,
    });
    const errors = await validate(dto, { whitelist: true });

    expect(errors).toHaveLength(0);
    expect(dto.rental_price_per_day).toBe(150);
    expect(dto.category_id).toBe(2);
    expect(dto).not.toHaveProperty('status');
    expect(dto).not.toHaveProperty('owner');
    expect(dto).not.toHaveProperty('id');
  });
});
