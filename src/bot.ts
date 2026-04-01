import dotenv from 'dotenv';
import { startTelegramBot } from './apps/telegram/startTelegramBot';

dotenv.config({ override: true });

startTelegramBot();
console.log('Telegram bot (TS) запущен');
