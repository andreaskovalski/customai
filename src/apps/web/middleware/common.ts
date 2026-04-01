import express, { Express, Request, Response } from 'express';
import path from 'path';

export function registerCommonMiddleware(app: Express): void {
  app.use(express.json({ limit: '20mb' }));

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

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

