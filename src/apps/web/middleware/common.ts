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

  app.use(express.static('.'));
  app.get('/', (_req: Request, res: Response) => {
    res.sendFile(path.join(process.cwd(), 'chat.html'));
  });
}

