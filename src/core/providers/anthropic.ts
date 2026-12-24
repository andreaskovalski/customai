import axios from 'axios';
import { ChatMessage, LLMCallOptions, LLMProvider } from '../types';

export const DEFAULT_ANTHROPIC_MODEL = 'claude-sonnet-5-5';

interface AnthropicOptions {
  apiKey?: string;
  model?: string;
}

export function createAnthropicProvider(options: AnthropicOptions = {}): LLMProvider {
  return {
    name: 'anthropic',
    async call(messages: ChatMessage[], callOptions: LLMCallOptions): Promise<string> {
      const apiKey = options.apiKey || process.env.ANTHROPIC_API_KEY;
      if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set');

      // Anthropic requires a separate system message
      const systemMsg = messages.find(m => m.role === 'system');
      const chatMessages = messages.filter(m => m.role !== 'system');

      const response = await axios.post(
        'https://api.anthropic.com/v1/messages',
        {
          model: options.model || process.env.ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL,
          max_tokens: callOptions.maxTokens,
          system: systemMsg?.content,
          messages: chatMessages
        },
        {
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json'
          },
          timeout: callOptions.timeout
        }
      );

      const content = response.data?.content;
      if (Array.isArray(content) && content.length > 0) {
        const text = content.find((c: { type: string; text?: string }) => c.type === 'text');
        if (text?.text) return text.text;
      }

      throw new Error('Invalid response from Anthropic');
    }
  };
}

