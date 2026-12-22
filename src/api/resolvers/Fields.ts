import { Context } from '../handler.js';
import type { ImageSchema } from '../db/schemas/Image.js';
import type { ProjectSchema } from '../db/schemas/Project.js';
import { buildImgUrl } from '../db/models/utils.js';
import type { SignedImageUrl } from '../../@types/graphql.js';

// Field level resolvers
// NOTE: For more information on resolver chains and when to use field-level resolvers, see:
// https://www.apollographql.com/docs/apollo-server/data/resolvers/#resolver-chains

export default {
  Project: {
    internalDescription: (parent: ProjectSchema, _: unknown, context: Context) =>
      context.user['is_superuser'] ? parent.internalDescription : null,
    pointOfContact: (parent: ProjectSchema, _: unknown, context: Context) =>
      context.user['is_superuser'] ? parent.pointOfContact : null,
  },
  Image: {
    url: (parent: ImageSchema, _: unknown, context: Context) =>
      Object.fromEntries(
        (['original', 'medium', 'small'] as Array<keyof SignedImageUrl>).map((size) => [
          size,
          buildImgUrl(parent, context.config, size),
        ]),
      ),
  },
};
