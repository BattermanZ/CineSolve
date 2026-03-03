interface CookieOptions {
  maxAge?: number;
  expires?: Date;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
  path?: string;
  domain?: string;
}

const defaultOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'Lax',
  path: '/'
};

/**
 * Set a cookie with secure defaults
 */
export function setCookie(
  name: string,
  value: string,
  options: CookieOptions = {}
): string {
  const opts = { ...defaultOptions, ...options };
  const parts: string[] = [`${name}=${encodeURIComponent(value)}`];

  if (typeof opts.maxAge !== 'undefined') {
    parts.push(`Max-Age=${opts.maxAge}`);
  }

  if (opts.expires) {
    parts.push(`Expires=${opts.expires.toUTCString()}`);
  }

  if (opts.path) {
    parts.push(`Path=${opts.path}`);
  }

  if (opts.domain) {
    parts.push(`Domain=${opts.domain}`);
  }

  if (opts.httpOnly) {
    parts.push('HttpOnly');
  }

  if (opts.secure) {
    parts.push('Secure');
  }

  if (opts.sameSite) {
    parts.push(`SameSite=${opts.sameSite}`);
  }

  return parts.join('; ');
}

/**
 * Parse a cookie string into an object
 */
export function parseCookies(cookieStr: string): Record<string, string> {
  return cookieStr
    .split(';')
    .map(pair => pair.trim().split('='))
    .reduce((acc, [key, value]) => {
      if (key && value) {
        acc[key] = decodeURIComponent(value);
      }
      return acc;
    }, {} as Record<string, string>);
}

/**
 * Delete a cookie by setting its expiration in the past
 */
export function deleteCookie(name: string, options: CookieOptions = {}): string {
  return setCookie(name, '', {
    ...options,
    expires: new Date(0),
    maxAge: 0
  });
}

/**
 * Validate cookie name and value
 */
export function validateCookie(name: string, value: string): boolean {
  // Cookie names must not be empty and must not contain special characters
  if (!name || /[^a-zA-Z0-9_-]/.test(name)) {
    return false;
  }

  // Cookie values should not contain certain characters
  if (value && /[;\r\n\s]/.test(value)) {
    return false;
  }

  return true;
}

/**
 * Create a session cookie (expires when browser closes)
 */
export function setSessionCookie(
  name: string,
  value: string,
  options: CookieOptions = {}
): string {
  return setCookie(name, value, {
    ...options,
    expires: undefined,
    maxAge: undefined
  });
}

/**
 * Create a persistent cookie with a specified max age
 */
export function setPersistentCookie(
  name: string,
  value: string,
  maxAgeInSeconds: number,
  options: CookieOptions = {}
): string {
  return setCookie(name, value, {
    ...options,
    maxAge: maxAgeInSeconds
  });
} 
