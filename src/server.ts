import dotenv from 'dotenv';
import { createWebApp } from './apps/web/createApp';

dotenv.config({ override: true });

const port = Number(process.env.PORT || 3000);
const app = createWebApp();

app.listen(port, () => {
  console.log(`CustomAI (TS) listening on http://localhost:${port}`);
});

