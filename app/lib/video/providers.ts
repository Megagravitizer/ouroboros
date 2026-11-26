/**
 * Ouroboros Video Studio: provider catalogue and request builders.
 *
 * Higgsfield  - https://api.higgsfield.ai, auth "Key <id>:<secret>", async (submit -> poll status_url).
 * Flow        - Google Flow has no public API; its video models are reached through the
 *               Gemini API. Gemini Omni Flash (gemini-omni-1.1-flash) generates and edits
 *               video through the Interactions API.
 */

export type VideoEngine = 'higgsfield' | 'flow';
export type VideoMode = 'text' | 'image' | 'edit' | 'extend';

export interface HiggsfieldModel {
  id: string;
  label: string;

  /** Endpoint path per mode, relative to https://api.higgsfield.ai */
  endpoints: Partial<Record<VideoMode, string>>;
  aspectRatios?: string[];
  resolutions: string[];
  maxDuration: number;
}

export const HIGGSFIELD_BASE_URL = 'https://api.higgsfield.ai';

export const HIGGSFIELD_MODELS: HiggsfieldModel[] = [
  {
    id: 'seedance-2.5',
    label: 'Seedance 2.5 (generate, edit, extend)',
    endpoints: {
      text: 'bytedance/seedance-2.5/text-to-video',
      image: 'bytedance/seedance-2.5/image-to-video',
      edit: 'bytedance/seedance-2.5/video-edit',
      extend: 'bytedance/seedance-2.5/video-extend',
    },
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    resolutions: ['480p', '720p', '1080p'],
    maxDuration: 30,
  },
  {
    id: 'seedance-2.0',
    label: 'Seedance 2.0',
    endpoints: {
      text: 'bytedance/seedance-2.0/text-to-video',
      image: 'bytedance/seedance-2.0/image-to-video',
    },
    aspectRatios: ['16:9', '9:16', '1:1'],
    resolutions: ['480p', '720p', '1080p'],
    maxDuration: 30,
  },
];

export const FLOW_MODEL = 'gemini-omni-1.1-flash';
export const FLOW_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
export const FLOW_ASPECT_RATIOS = ['16:9', '9:16'];
export const FLOW_RESOLUTIONS = ['360p', '720p', '1080p', '4k'];

/** Endpoint paths look like "vendor/model/workflow"; anything else is rejected (no SSRF via the path). */
const ENDPOINT_PATTERN = /^[a-z0-9-]+\/[a-z0-9.-]+\/[a-z0-9-]+$/;
const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{6,80}$/;

export function isValidHiggsfieldEndpoint(path: string): boolean {
  return ENDPOINT_PATTERN.test(path);
}

export function isValidRequestId(id: string): boolean {
  return REQUEST_ID_PATTERN.test(id);
}

export function higgsfieldAuthHeader(keyId: string, keySecret: string): string {
  return `Key ${keyId}:${keySecret}`;
}

export interface HiggsfieldInput {
  mode: VideoMode;
  prompt: string;
  imageUrl?: string;
  endImageUrl?: string;
  videoUrl?: string;
  duration?: number;
  resolution?: string;
  aspectRatio?: string;
  generateAudio?: boolean;
}

function isHttpUrl(value?: string): value is string {
  if (!value) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Builds a request body that only contains fields the Seedance endpoints accept. */
export function buildHiggsfieldBody(input: HiggsfieldInput): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const prompt = input.prompt.trim();

  if (prompt) {
    body.prompt = prompt;
  }

  if (input.resolution) {
    body.resolution = input.resolution;
  }

  if (typeof input.generateAudio === 'boolean') {
    body.generate_audio = input.generateAudio;
  }

  switch (input.mode) {
    case 'text':
      if (!prompt) {
        throw new Error('Write a prompt for the video.');
      }

      if (input.aspectRatio) {
        body.aspect_ratio = input.aspectRatio;
      }

      if (input.duration) {
        body.duration = clampDuration(input.duration);
      }

      break;
    case 'image':
      if (!isHttpUrl(input.imageUrl)) {
        throw new Error('Higgsfield needs a public image URL (https://...).');
      }

      body.image_url = input.imageUrl;

      if (isHttpUrl(input.endImageUrl)) {
        body.end_image_url = input.endImageUrl;
      }

      if (input.duration) {
        body.duration = clampDuration(input.duration);
      }

      break;
    case 'edit':
    case 'extend':
      if (!prompt) {
        throw new Error('Describe the edit you want.');
      }

      if (!isHttpUrl(input.videoUrl)) {
        throw new Error('Higgsfield needs a public video URL. Pick a Higgsfield clip or paste a link.');
      }

      body.video_url = input.videoUrl;

      if (input.mode === 'extend' && input.duration) {
        body.duration = clampDuration(input.duration);
      }

      break;
  }

  return body;
}

function clampDuration(value: number) {
  return Math.min(30, Math.max(4, Math.round(value)));
}

export interface FlowMedia {
  data: string;
  mimeType: string;
}

export interface FlowInput {
  mode: VideoMode;
  prompt: string;
  image?: FlowMedia;
  video?: FlowMedia;
  previousInteractionId?: string;
  aspectRatio?: string;
  resolution?: string;
}

/** Builds a Gemini Interactions API request for Gemini Omni Flash. */
export function buildFlowBody(input: FlowInput): Record<string, unknown> {
  const prompt = input.prompt.trim();

  if (!prompt) {
    throw new Error('Write a prompt for the video.');
  }

  const body: Record<string, unknown> = {
    model: FLOW_MODEL,
    response_format: {
      type: 'video',
      ...(input.aspectRatio && FLOW_ASPECT_RATIOS.includes(input.aspectRatio)
        ? { aspect_ratio: input.aspectRatio }
        : {}),
      ...(input.resolution && FLOW_RESOLUTIONS.includes(input.resolution) ? { resolution: input.resolution } : {}),
    },
  };

  // Conversational edit of a clip Omni made earlier: only the instruction is sent.
  if (input.previousInteractionId && (input.mode === 'edit' || input.mode === 'extend') && !input.video) {
    body.previous_interaction_id = input.previousInteractionId;
    body.input = input.mode === 'extend' ? `Extend this video: ${prompt}` : prompt;

    if (input.mode === 'extend') {
      body.generation_config = { video_config: { task: 'extend' } };
    }

    return body;
  }

  const parts: Record<string, unknown>[] = [];

  if (input.mode === 'image') {
    if (!input.image) {
      throw new Error('Choose an image to animate.');
    }

    parts.push({ type: 'image', data: input.image.data, mime_type: input.image.mimeType });
  }

  if (input.mode === 'edit' || input.mode === 'extend') {
    if (!input.video) {
      throw new Error('Choose a clip (10 seconds or less) to edit.');
    }

    parts.push({ type: 'video', data: input.video.data, mime_type: input.video.mimeType });
    body.generation_config = { video_config: { task: input.mode } };
  }

  if (parts.length === 0) {
    body.input = prompt;
  } else {
    parts.push({ type: 'text', text: prompt });
    body.input = parts;
  }

  return body;
}

export interface ExtractedVideo {
  data?: string;
  uri?: string;
  mimeType: string;
}

/** Finds the generated video in a raw Interactions API response (steps -> model_output -> video). */
export function extractFlowVideo(response: unknown): ExtractedVideo | undefined {
  const seen = new Set<unknown>();

  const visit = (node: unknown): ExtractedVideo | undefined => {
    if (!node || typeof node !== 'object' || seen.has(node)) {
      return undefined;
    }

    seen.add(node);

    const record = node as Record<string, unknown>;
    const mime = (record.mime_type ?? record.mimeType) as string | undefined;

    if (
      (record.type === 'video' || (typeof mime === 'string' && mime.startsWith('video/'))) &&
      (typeof record.data === 'string' || typeof record.uri === 'string')
    ) {
      return {
        data: typeof record.data === 'string' ? record.data : undefined,
        uri: typeof record.uri === 'string' ? record.uri : undefined,
        mimeType: typeof mime === 'string' ? mime : 'video/mp4',
      };
    }

    for (const value of Object.values(record)) {
      const found = visit(value);

      if (found) {
        return found;
      }
    }

    return undefined;
  };

  return visit(response);
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);

  let binary = '';

  const chunk = 0x8000;

  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }

  return btoa(binary);
}
