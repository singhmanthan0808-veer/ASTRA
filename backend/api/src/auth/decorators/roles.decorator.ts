import { SetMetadata } from '@nestjs/common';
import { GlobalRole } from '@prisma/client';

export const ROLES_KEY = 'required_roles';

export const Roles = (...roles: GlobalRole[]) =>
  SetMetadata(ROLES_KEY, roles);