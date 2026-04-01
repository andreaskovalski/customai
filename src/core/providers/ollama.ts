import axios from 'axios';
import { ChatMessage, LLMCallOptions, LLMProvider } from '../types';

interface OllamaOptions {
  model?: string;
  baseUrl?: string;
}

export function createOllamaProvider(options: OllamaOptions = {}): LLMProvider {
  return {
    name: 'ollama',
    async call(messages: ChatMessage[], callOptions: LLMCallOptions): Promise<string> {
      const baseUrl = options.baseUrl || process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
      const model = options.model || process.env.OLLAMA_MODEL || 'llama3';

      const response = await axios.post(
        `${baseUrl}/api/chat`,
        {
          model,
          messages,
          stream: false,
          options: { num_predict: callOptions.maxTokens }
        },
        { timeout: callOptions.timeout }
      );

      const text = response.data?.message?.content;
      if (text) return text;

      throw new Error('Invalid response from Ollama');
    }
  };
}

