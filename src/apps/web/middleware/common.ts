import express, { Express, Request, Response } from 'express';
import path from 'path';

export function registerCommonMiddleware(app: Express): void {
  app.use(express.json({ limit: '20mb' }));

  // No CORS headers on purpose: the UI is served from the same origin as the API.

  const angularDistDir = path.join(process.cwd(), 'ui-angular', 'dist', 'ui-angular', 'browser');
  const angularIndexPath = path.join(angularDistDir, 'index.html');

  // Serve Angular build assets only.
  app.use(express.static(angularDistDir));

  app.get('/', (_req: Request, res: Response) => {
    res.sendFile(angularIndexPath, (err) => {
      if (err) {
        res.status(503).send('Angular UI is not built. Run: npm run ui:build');
      }
    });
  });
}

