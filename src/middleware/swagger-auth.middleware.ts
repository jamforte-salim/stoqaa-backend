import { Request, Response, NextFunction } from 'express';

export function swaggerBasicAuth(user: string, password: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Basic ')) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Stoqaa API Docs"');
      return res.status(401).send('Authentication required');
    }
    const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
    const sep = decoded.indexOf(':');
    const u = sep >= 0 ? decoded.slice(0, sep) : decoded;
    const p = sep >= 0 ? decoded.slice(sep + 1) : '';
    if (u === user && p === password) return next();
    res.setHeader('WWW-Authenticate', 'Basic realm="Stoqaa API Docs"');
    return res.status(401).send('Invalid credentials');
  };
}
