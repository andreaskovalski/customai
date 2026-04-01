import axios from 'axios';
import { ChatMessage, LLMCallOptions, LLMProvider } from '../types';

interface OpenAIOptions {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  authMode?: 'auto' | 'bearer' | 'api-key';
}

function extractText(data: unknown): string {
  const d = data as {
    choices?: Array<{ message?: { content?: string }; text?: string }>;
  };

  if (d.choices?.length) {
    const first = d.choices[0];
    const text = first.message?.content || first.text;
    if (text) return text;
  }

  throw new Error('Invalid response from OpenAI');
}

export function createOpenAIProvider(options: OpenAIOptions = {}): LLMProvider {
  return {
    name: 'openai',
    async call(messages: ChatMessage[], callOptions: LLMCallOptions): Promise<string> {
      const apiKey = options.apiKey || process.env.OPENAI_API_KEY;
      if (!apiKey) throw new Error('OPENAI_API_KEY not set');

      const baseUrl = options.baseUrl || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
      const authMode = (options.authMode || process.env.OPENAI_AUTH_MODE || 'auto').toLowerCase();

      const defaultAuthMode =
        authMode === 'auto'
          ? (baseUrl.includes('inference.ai.azure.com') ? 'api-key' : 'bearer')
          : authMode;

      const headersFor = (mode: string) => {
        if (mode === 'api-key') {
          return { 'api-key': apiKey, 'Content-Type': 'application/json' };
        }
        return { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
      };

      const requestBody = {
        model: options.model || process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
        messages,
        max_tokens: callOptions.maxTokens
      };

      try {
        const response = await axios.post(
          `${baseUrl}/chat/completions`,
          requestBody,
          {
            headers: headersFor(defaultAuthMode),
            timeout: callOptions.timeout
          }
        );
        return extractText(response.data);
      } catch (error) {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        const canRetryWithAlternateAuth = authMode === 'auto' && status === 401;

        if (!canRetryWithAlternateAuth) throw error;

        const alternateAuthMode = defaultAuthMode === 'api-key' ? 'bearer' : 'api-key';
        const retryResponse = await axios.post(
          `${baseUrl}/chat/completions`,
          requestBody,
          {
            headers: headersFor(alternateAuthMode),
            timeout: callOptions.timeout
          }
        );
        return extractText(retryResponse.data);
      }
    }
  };
}

