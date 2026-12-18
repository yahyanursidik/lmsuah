import { z } from 'zod';
import { ValidationError } from '../middleware/validation.js';

export async function validateBody<T extends z.ZodType>(
  request: Request,
  schema: T
): Promise<z.infer<T>> {
  try {
    const body = await request.json();
    return schema.parse(body);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      throw new ValidationError(err.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; '), err.issues);
    }
    throw new ValidationError('Gagal membaca body JSON');
  }
}

export { ValidationError };
