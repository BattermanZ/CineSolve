import type { NextApiRequest, NextApiResponse } from 'next';

type JsonValue = unknown;

export function createMockReq(partial: Partial<NextApiRequest>): NextApiRequest {
  const headers = partial.headers;
  if (!headers) {
    return partial as NextApiRequest;
  }

  const normalizedHeaders: Record<string, string | string[] | undefined> = {};
  for (const [key, value] of Object.entries(headers as Record<string, any>)) {
    normalizedHeaders[key.toLowerCase()] = value;
  }

  return { ...partial, headers: normalizedHeaders } as NextApiRequest;
}

export function createMockRes() {
  const headers: Record<string, string | string[]> = {};
  let statusCode = 200;
  let jsonBody: JsonValue | undefined;
  let sentBody: unknown;

  const res: Partial<NextApiResponse> = {};

  res.setHeader = (name: string, value: string | string[]) => {
    headers[name.toLowerCase()] = value;
    return res as NextApiResponse;
  };

  res.getHeader = (name: string) => {
    return headers[name.toLowerCase()];
  };

  res.status = (code: number) => {
    statusCode = code;
    return res as NextApiResponse;
  };

  res.json = (body: JsonValue) => {
    jsonBody = body;
    return res as NextApiResponse;
  };

  res.send = (body: unknown) => {
    sentBody = body;
    return res as NextApiResponse;
  };

  return {
    res: res as NextApiResponse,
    get statusCode() {
      return statusCode;
    },
    get jsonBody() {
      return jsonBody;
    },
    get sentBody() {
      return sentBody;
    },
    get headers(): Record<string, string | string[]> {
      return { ...headers };
    },
  };
}
