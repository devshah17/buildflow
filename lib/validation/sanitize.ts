import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'a',
  'hr',
  'span',
];

const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions['allowedAttributes'] = {
  a: ['href', 'target', 'rel'],
  span: ['data-mention-id', 'data-mention-label', 'class'],
  code: ['class'],
  pre: ['class'],
};

/**
 * Sanitizes rich-text HTML produced by TipTap so stored descriptions and
 * comments cannot inject scripts, event handlers, or unsafe protocols.
 */
export function sanitizeRichText(dirtyHtml: string): string {
  const cleaned = sanitizeHtml(dirtyHtml, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      a: ['http', 'https', 'mailto'],
    },
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', {
        rel: 'noopener noreferrer',
        target: '_blank',
      }),
    },
  }).trim();

  return cleaned;
}

/**
 * Converts rich HTML into readable plain text for previews and activity logs.
 */
export function stripHtmlToPlainText(html: string): string {
  const spaced = html.replace(/<\/(p|div|h[1-6]|li|blockquote|pre)>/gi, '</$1> ');
  return sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, ' ')
    .trim();
}
