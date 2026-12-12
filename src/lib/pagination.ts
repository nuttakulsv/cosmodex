import { integer } from './validation.ts';

export function paginate<T>(rows: T[], params = new URLSearchParams(), initial = 20, maximum = 100) {
  const limit = integer(params.get('limit') ?? String(initial), 'limit', 1, maximum);
  const offset = integer(params.get('cursor') ?? '0', 'cursor', 0, rows.length);
  return {
    items: rows.slice(offset, offset + limit),
    total: rows.length,
    next_cursor: offset + limit < rows.length ? String(offset + limit) : null,
  };
}
