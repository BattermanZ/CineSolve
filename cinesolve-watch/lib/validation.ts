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
  'script',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'svg',
  'math',
  'base',
  'template',
  'frame',
  'frameset',
  'applet',
]);

const ALLOWED_PROTOCOLS = new Set([
  'http:', 'https:', 'mailto:', 'tel:'
]);

const URL_ATTRIBUTES = new Set(['href', 'src', 'action', 'formaction', 'poster', 'xlink:href']);

type HtmlParser = {
  parseFromString: (input: string, mimeType: DOMParserSupportedType) => Document;
};

function createDomParser(): HtmlParser {
  if (typeof DOMParser !== 'undefined') {
    return new DOMParser();
  }
  return new XmlDomParser() as unknown as HtmlParser;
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

export function validateNewsletterHtml(html: string): boolean {
  return validateHtml(html);
}

function isAllowedUrlValue(rawValue: string): boolean {
  const value = rawValue.trim();
  if (!value) return false;
  if (/[\u0000-\u001F\u007F]/.test(value)) return false;
  if (value.startsWith('#')) return true;
  if (value.startsWith('//')) return true;
  if (value.startsWith('/') || value.startsWith('./') || value.startsWith('../')) return true;

  const explicitSchemeMatch = value.match(/^([a-zA-Z][a-zA-Z\d+\-.]*):/);
  if (!explicitSchemeMatch) {
    return true;
  }

  return ALLOWED_PROTOCOLS.has(explicitSchemeMatch[1].toLowerCase() + ':');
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

      if (URL_ATTRIBUTES.has(attrName)) {
        const url = attr.value;
        if (!isAllowedUrlValue(url)) {
          logger.warn('Disallowed URL value in attribute', { attribute: attrName, url });
          throw new Error(`Disallowed URL in attribute: ${attrName}`);
        }
      }

      if (
        attrName === 'style' &&
        /expression\s*\(|url\s*\(\s*['"]?\s*javascript:/i.test(attr.value)
      ) {
        logger.warn('Disallowed CSS content found:', { tag: tagName });
        throw new Error(`Disallowed CSS content on ${tagName}`);
      }

      if (attrName === 'srcdoc') {
        logger.warn('Disallowed srcdoc attribute found:', { tag: tagName });
        throw new Error(`Disallowed attribute: srcdoc on ${tagName}`);
      }
    }

    if (tagName === 'style') {
      const css = element.textContent || '';
      if (/expression\s*\(|url\s*\(\s*['"]?\s*javascript:|@import\s+['"]?\s*javascript:/i.test(css)) {
        logger.warn('Disallowed CSS content found in style tag');
        throw new Error('Disallowed CSS content in style tag');
      }
    }

    if (tagName === 'link') {
      const rel = (element.getAttribute('rel') || '').trim().toLowerCase();
      if (rel !== 'stylesheet') {
        logger.warn('Disallowed link rel value', { rel });
        throw new Error('Disallowed link rel value');
      }
    }

    if (tagName === 'meta') {
      const httpEquiv = (element.getAttribute('http-equiv') || '').trim().toLowerCase();
      if (httpEquiv === 'refresh') {
        logger.warn('Disallowed meta http-equiv refresh');
        throw new Error('Disallowed meta refresh');
      }
    }
  }

  for (let i = 0; i < node.childNodes.length; i++) {
    validateNode(node.childNodes[i]);
  }
}
