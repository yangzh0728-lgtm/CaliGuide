import type { Request, Response, RequestHandler } from 'express';

export interface VerifiedUser {
  id: string;
  app_metadata?: Record<string, unknown>;
  email_confirmed_at?: string;
  is_anonymous?: boolean;
}
export interface AuthVerifier {
  auth: { getUser: (token: string) => Promise<{ data: { user: VerifiedUser | null }; error: unknown }> };
}

// The callback receives only the identity verified by the auth server.
export function createAuthenticatedHandler(
  client: AuthVerifier | null,
  handle: (req: Request, res: Response, user: VerifiedUser) => Promise<unknown>,
): RequestHandler {
  return async (req, res) => {
    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    if (!token) { res.status(401).json({ error: 'Sign in required' }); return; }
    if (!client) { res.status(503).json({ error: 'Service unavailable' }); return; }
    try {
      const { data, error } = await client.auth.getUser(token);
      if (res.destroyed) return;
      if (error || !data.user) { res.status(401).json({ error: 'Sign in required' }); return; }
      await handle(req, res, data.user);
    } catch {
      if (!res.headersSent) res.status(503).json({ error: 'Service unavailable' });
      else res.end();
    }
  };
}
