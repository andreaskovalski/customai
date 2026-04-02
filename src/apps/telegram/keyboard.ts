import TelegramBot from 'node-telegram-bot-api';
import { TELEGRAM_UI } from '../../config/prompts';

export function getMainKeyboard(): TelegramBot.SendMessageOptions {
  return {
    reply_markup: {
      keyboard: [
        [{ text: TELEGRAM_UI.BUTTON_SEARCH }, { text: TELEGRAM_UI.BUTTON_HELP }],
        [{ text: TELEGRAM_UI.BUTTON_SHARE_LOCATION, request_location: true }],
        [{ text: TELEGRAM_UI.BUTTON_REMEMBER }, { text: TELEGRAM_UI.BUTTON_CLEAR_MEMORY }],
        [{ text: TELEGRAM_UI.BUTTON_CLEAR }, { text: TELEGRAM_UI.BUTTON_DELETE_FILES }],
        [{ text: TELEGRAM_UI.BUTTON_CLEAR_STORE }, { text: TELEGRAM_UI.BUTTON_MENU }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
}
