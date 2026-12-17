import axios from 'axios';
import { ChatMessage, LLMCallOptions, LLMProvider } from '../types';

interface MistralOptions {
  apiKey?: string;
  model?: string;
}

function extractText(data: unknown): string {
  const d = data as {
    choices?: Array<{ message?: { content?: string }; text?: string; content?: string }>;
    output?: Array<{ content?: string | Array<{ text?: string }> }>;
  };

  if (d.choices?.length) {
    const first = d.choices[0];
    const text = first.message?.content || first.text || first.content;
    if (text) return text;
  }

  if (Array.isArray(d.output)) {
    for (const item of d.output) {
      if (typeof item.content === 'string') return item.content;
      if (Array.isArray(item.content)) {
        for (const piece of item.content) {
          if (piece?.text) return piece.text;
        }
      }
    }
  }

  throw new Error('Invalid response from Mistral');
}

export function createMistralProvider(options: MistralOptions = {}): LLMProvider {
  return {
    name: 'mistral',
    async call(messages: ChatMessage[], callOptions: LLMCallOptions): Promise<string> {
      const apiKey = options.apiKey || process.env.MISTRAL_API_KEY;
      if (!apiKey) throw new Error('MISTRAL_API_KEY not set');

      const response = await axios.post(
        'https://api.mistral.ai/v1/chat/completions',
        {
          model: options.model || process.env.MISTRAL_MODEL || 'mistral-large-latest',
          messages,
          max_tokens: callOptions.maxTokens
        },
        {
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          timeout: callOptions.timeout
        }
      );

      return extractText(response.data);
    }
  };
}

