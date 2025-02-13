import { z } from 'zod';
import { logger } from './logger';
import { DOMParser } from '@xmldom/xmldom';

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
    .transform((html) => validateAndSanitizeHtml(html)),
  sentAt: z.string().datetime('Invalid date format'),
});

// API key schema
export const apiKeySchema = z.object({
  key: z.string().min(32, 'API key must be at least 32 characters'),
  name: z.string().min(1, 'Name is required'),
});

// List of allowed HTML tags and their allowed attributes
const ALLOWED_TAGS = new Set([
  'div', 'p', 'span', 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'em', 'i', 'b', 'img', 'br', 'ul', 'ol', 'li'
]);

const ALLOWED_ATTRIBUTES = new Set([
  'href', 'src', 'alt', 'title', 'class', 'id', 'style',
  'target', 'rel'
]);

const ALLOWED_PROTOCOLS = new Set([
  'http:', 'https:', 'mailto:', 'tel:'
]);

function validateAndSanitizeHtml(html: string): string {
  try {
    const parser = new DOMParser({
      errorHandler: {
        warning: (msg) => logger.warn('HTML parsing warning:', { msg }),
        error: (msg) => logger.error('HTML parsing error:', { msg }),
        fatalError: (msg) => {
          logger.error('Fatal HTML parsing error:', { msg });
          throw new Error('Invalid HTML structure');
        }
      }
    });

    const doc = parser.parseFromString(html, 'text/html');
    
    // Validate structure
    validateNode(doc.documentElement);

    // If we got here, the HTML is valid
    return html;
  } catch (error) {
    logger.error('HTML validation failed:', { error });
    throw new Error('Invalid HTML content');
  }
}

function validateNode(node: Node) {
  if (node.nodeType === 1) { // ELEMENT_NODE
    const element = node as Element;
    const tagName = element.tagName.toLowerCase();

    // Check if tag is allowed
    if (!ALLOWED_TAGS.has(tagName)) {
      logger.warn('Disallowed HTML tag found:', { tag: tagName });
      throw new Error(`Disallowed HTML tag: ${tagName}`);
    }

    // Check attributes
    for (let i = 0; i < element.attributes.length; i++) {
      const attr = element.attributes[i];
      if (!ALLOWED_ATTRIBUTES.has(attr.name.toLowerCase())) {
        logger.warn('Disallowed attribute found:', { attribute: attr.name, tag: tagName });
        throw new Error(`Disallowed attribute: ${attr.name} on ${tagName}`);
      }

      // Special validation for href/src attributes
      if (attr.name === 'href' || attr.name === 'src') {
        const url = attr.value.toLowerCase();
        const protocol = url.split(':')[0] + ':';
        if (!ALLOWED_PROTOCOLS.has(protocol)) {
          logger.warn('Disallowed URL protocol:', { protocol, url });
          throw new Error(`Disallowed URL protocol: ${protocol}`);
        }
      }
    }
  }

  // Recursively validate child nodes
  for (let i = 0; i < node.childNodes.length; i++) {
    validateNode(node.childNodes[i]);
  }
} 