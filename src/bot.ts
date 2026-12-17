import dotenv from 'dotenv';
import { startTelegramBots } from './apps/telegram/startTelegramBot';

dotenv.config({ override: true });

const startedBots = startTelegramBots();
console.log(`Telegram bots started: ${startedBots.length}`);
for (const instance of startedBots) {
	console.log(`- ${instance.id} (${instance.purpose}) scope=${instance.scopeKey}`);
}

async function shutdown(signal: string): Promise<void> {
	console.log(`Received ${signal}, stopping Telegram polling...`);
	await Promise.all(startedBots.map(async (instance) => {
		try {
			await instance.bot.stopPolling();
			console.log(`Stopped: ${instance.id}`);
		} catch (err) {
			console.error(`Failed to stop ${instance.id}:`, err instanceof Error ? err.message : String(err));
		}
	}));
	process.exit(0);
}

process.on('SIGINT', () => {
	void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
	void shutdown('SIGTERM');
});
