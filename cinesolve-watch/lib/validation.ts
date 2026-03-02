import { z } from 'zod';
import { DOMParser as XmlDomParser } from '@xmldom/xmldom';
import { logger } from './logger';

// IMDB ID format: tt followed by 7-8 digits
export const imdbIdSchema = z.string().regex(/^tt\d{7,8}$/, {
  message: 'Invalid IMDB ID format. Must start with "tt" followed by 7-8 digits.',
});

export const validateImdbId = (imdbId: string): boolean => {
  try {
    imdbIdSchema.parse(imdbId);
    return true;
  } catch (error) {
    logger.warn('Invalid IMDB ID format:', { imdbId, error });
    return false;
  }
};

// Newsletter schema
export const newsletterSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  html: z.string()
    .min(1, 'HTML content is required')
    .refine((html) => validateHtml(html), {
      message: 'Invalid HTML content',
    }),
  sentAt: z.string().datetime('Invalid date format'),
});

// API key schema
export const apiKeySchema = z.object({
  key: z.string().min(32, 'API key must be at least 32 characters'),
  name: z.string().min(1, 'Name is required'),
});

// Accept newsletter HTML broadly, but block known active-content vectors.
const DISALLOWED_TAGS = new Set([
  'script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select'
]);

const ALLOWED_PROTOCOLS = new Set([
  'http:', 'https:', 'mailto:', 'tel:'
]);

function createDomParser(): { parseFromString: (input: string, mimeType: string) => Document } {
  if (typeof DOMParser !== 'undefined') {
    return new DOMParser();
  }
  return new XmlDomParser() as unknown as { parseFromString: (input: string, mimeType: string) => Document };
}

function validateHtml(html: string): boolean {
  try {
    const dom = createDomParser().parseFromString(html, 'text/html');

    if (!dom || !dom.documentElement) {
      throw new Error('Invalid HTML structure');
    }

    validateNode(dom.documentElement);
    return true;
  } catch (error) {
    logger.error('HTML validation failed:', { error });
    return false;
  }
}

function validateNode(node: Node) {
  if (node.nodeType === 1) { // ELEMENT_NODE
    const element = node as Element;
    const tagName = element.tagName.toLowerCase();

    if (DISALLOWED_TAGS.has(tagName)) {
      logger.warn('Disallowed HTML tag found:', { tag: tagName });
      throw new Error(`Disallowed HTML tag: ${tagName}`);
    }

    for (let i = 0; i < element.attributes.length; i++) {
      const attr = element.attributes[i];
      const attrName = attr.name.toLowerCase();

      // Block inline event handlers like onclick/onerror.
      if (attrName.startsWith('on')) {
        logger.warn('Disallowed event handler attribute found:', { attribute: attrName, tag: tagName });
        throw new Error(`Disallowed attribute: ${attrName} on ${tagName}`);
      }

      if (attrName === 'href' || attrName === 'src') {
        const url = attr.value.toLowerCase();
        const protocol = url.split(':')[0] + ':';
        if (!ALLOWED_PROTOCOLS.has(protocol)) {
          logger.warn('Disallowed URL protocol:', { protocol, url });
          throw new Error(`Disallowed URL protocol: ${protocol}`);
        }
      }

      if (
        attrName === 'style' &&
        /expression\s*\(|url\s*\(\s*['"]?\s*javascript:/i.test(attr.value)
      ) {
        logger.warn('Disallowed CSS content found:', { tag: tagName });
        throw new Error(`Disallowed CSS content on ${tagName}`);
      }
    }
  }

  for (let i = 0; i < node.childNodes.length; i++) {
    validateNode(node.childNodes[i]);
  }
}
