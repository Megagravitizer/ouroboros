import { createOpenAI } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';
import { BaseProvider } from '~/lib/modules/llm/base-provider';
import type { ModelInfo } from '~/lib/modules/llm/types';
import type { IProviderSetting } from '~/types/model';

const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1';

/** Models that aren't chat LLMs (embeddings, rerankers, guards, OCR...) are hidden from the picker. */
const NON_CHAT =
  /(embed|rerank|guard|safety|reward|parse|ocr|clip|retriever|nv-ingest|asr|tts|riva|paddle|detector|segment|vista|cosmos|audio2|canary|parakeet|fastpitch)/i;

/** Coding-strong families first, so the best picks sit at the top of the dropdown. */
const PRIORITY = [
  /kimi/i,
  /minimax/i,
  /qwen.*coder/i,
  /deepseek/i,
  /glm/i,
  /nemotron.*super/i,
  /mistral-large/i,
  /qwen/i,
];

function rank(id: string) {
  const index = PRIORITY.findIndex((pattern) => pattern.test(id));
  return index === -1 ? PRIORITY.length : index;
}

function contextFor(id: string) {
  if (/kimi|step-5|1m/i.test(id)) {
    return 256000;
  }

  if (/minimax|deepseek|glm|qwen|nemotron|mistral-large|llama-4/i.test(id)) {
    return 128000;
  }

  return 32000;
}

export default class NvidiaProvider extends BaseProvider {
  name = 'NVIDIA';
  getApiKeyLink = 'https://build.nvidia.com/settings/api-keys';
  labelForGetApiKey = 'Get NVIDIA API key';

  config = {
    baseUrlKey: 'NVIDIA_API_BASE_URL',
    apiTokenKey: 'NVIDIA_API_KEY',
    baseUrl: NVIDIA_BASE_URL,
  };

  // The catalogue changes often, so models are fetched live from /models once a key is set.
  staticModels: ModelInfo[] = [];

  async getDynamicModels(
    apiKeys?: Record<string, string>,
    settings?: IProviderSetting,
    serverEnv: Record<string, string> = {},
  ): Promise<ModelInfo[]> {
    const { baseUrl, apiKey } = this.getProviderBaseUrlAndKey({
      apiKeys,
      providerSettings: settings,
      serverEnv,
      defaultBaseUrlKey: 'NVIDIA_API_BASE_URL',
      defaultApiTokenKey: 'NVIDIA_API_KEY',
    });

    if (!apiKey) {
      return [];
    }

    try {
      const response = await fetch(`${baseUrl || NVIDIA_BASE_URL}/models`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: this.createTimeoutSignal(8000),
      });

      if (!response.ok) {
        console.error(`NVIDIA API error: ${response.status} ${response.statusText}`);
        return [];
      }

      const data = (await response.json()) as { data?: Array<{ id: string }> };

      return (data.data ?? [])
        .map((model) => model.id)
        .filter((id) => id && !NON_CHAT.test(id))
        .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
        .map((id) => ({
          name: id,
          label: id,
          provider: this.name,
          maxTokenAllowed: contextFor(id),
          maxCompletionTokens: 16384,
        }));
    } catch (error) {
      console.error('Failed to fetch NVIDIA models:', error);
      return [];
    }
  }

  getModelInstance(options: {
    model: string;
    serverEnv: Env;
    apiKeys?: Record<string, string>;
    providerSettings?: Record<string, IProviderSetting>;
  }): LanguageModel {
    const { model, serverEnv, apiKeys, providerSettings } = options;

    const { baseUrl, apiKey } = this.getProviderBaseUrlAndKey({
      apiKeys,
      providerSettings: providerSettings?.[this.name],
      serverEnv: serverEnv as any,
      defaultBaseUrlKey: 'NVIDIA_API_BASE_URL',
      defaultApiTokenKey: 'NVIDIA_API_KEY',
    });

    if (!apiKey) {
      throw new Error(`Missing API key for ${this.name} provider`);
    }

    return createOpenAI({ baseURL: baseUrl || NVIDIA_BASE_URL, apiKey }).chat(model);
  }
}
