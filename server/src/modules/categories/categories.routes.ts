import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  categoryListResponse,
  categorySchema,
  createCategoryBody,
  updateCategoryBody,
} from './categories.schemas.js';
import type { CategoryService } from './categories.service.js';

const tag = 'Categories';

export function categoryEndpoints(categories: CategoryService) {
  return [
    endpoint({
      method: 'get',
      path: '/categories',
      tag,
      summary: 'Expense and income categories, defaults included',
      access: 'user',
      response: categoryListResponse,
      handler: ({ auth }) => categories.list(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/categories',
      tag,
      summary: 'Add a category or subcategory',
      access: 'user',
      body: createCategoryBody,
      response: categorySchema,
      status: 201,
      handler: ({ auth, body }) => categories.create(auth.userId, body),
    }),
    endpoint({
      method: 'patch',
      path: '/categories/:id',
      tag,
      summary: 'Rename, recolor or archive a category',
      access: 'user',
      params: idParams,
      body: updateCategoryBody,
      response: categorySchema,
      handler: ({ auth, params, body }) => categories.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/categories/:id',
      tag,
      summary: 'Delete a category; its transactions move to the parent or to "other"',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await categories.remove(auth.userId, params.id);
        return undefined;
      },
    }),
  ];
}
