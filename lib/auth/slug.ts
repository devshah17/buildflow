/**
 * Converts a display name into a lowercase hyphenated URL slug.
 */
export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);

  return cleaned.length >= 2 ? cleaned : `item-${cleaned || '1'}`;
}

/**
 * Generates a unique slug by appending an incrementing numeric suffix on collisions.
 */
export async function generateUniqueSlug(
  baseInput: string,
  existsFn: (candidate: string) => Promise<boolean>,
): Promise<string> {
  const base = slugify(baseInput);
  if (!(await existsFn(base))) {
    return base;
  }

  for (let suffix = 2; suffix < 1000; suffix++) {
    const candidate = `${base.slice(0, 58)}-${suffix}`;
    if (!(await existsFn(candidate))) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique slug');
}
