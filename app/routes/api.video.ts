import type { ActionFunctionArgs } from 'react-router';
import { getApiKeysFromCookie } from '~/lib/api/cookies';
import { withSecurity } from '~/lib/security';
import {
  FLOW_ENDPOINT,
  HIGGSFIELD_BASE_URL,
  arrayBufferToBase64,
  buildFlowBody,
  buildHiggsfieldBody,
  extractFlowVideo,
  higgsfieldAuthHeader,
  isValidHiggsfieldEndpoint,
  isValidRequestId,
  type FlowInput,
  type HiggsfieldInput,
} from '~/lib/video/providers';

const MAX_REMOTE_VIDEO_BYTES = 25 * 1024 * 1024;

type Keys = { higgsfieldId?: string; higgsfieldSecret?: string; gemini?: string };

function readKeys(request: Request, context: any): Keys {
  const cookieKeys = getApiKeysFromCookie(request.headers.get('Cookie'));

  const env = { ...(typeof process !== 'undefined' ? process.env : {}), ...(context?.cloudflare?.env ?? {}) } as Record<
    string,
    string | undefined
  >;

  return {
    higgsfieldId: cookieKeys.HIGGSFIELD_API_KEY_ID || env.HIGGSFIELD_API_KEY_ID,
    higgsfieldSecret: cookieKeys.HIGGSFIELD_API_KEY_SECRET || env.HIGGSFIELD_API_KEY_SECRET,
    gemini: cookieKeys.GEMINI_API_KEY || env.GEMINI_API_KEY || env.GOOGLE_GENERATIVE_AI_API_KEY,
  };
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

async function readError(response: Response) {
  const text = await response.text().catch(() => '');

  try {
    const parsed = JSON.parse(text) as any;
    return parsed?.error?.message || parsed?.detail || parsed?.message || text.slice(0, 300);
  } catch {
    return text.slice(0, 300) || response.statusText;
  }
}

/** Only fetch public https media (blocks localhost and private networks). */
function isSafePublicUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();

    if (url.protocol !== 'https:') {
      return false;
    }

    return !(
      host === 'localhost' ||
      host.endsWith('.local') ||
      host === '[::1]' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    );
  } catch {
    return false;
  }
}

async function fetchRemoteVideo(url: string) {
  if (!isSafePublicUrl(url)) {
    throw new Error('Only public https video links can be used.');
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Could not download the source clip (${response.status}).`);
  }

  const buffer = await response.arrayBuffer();

  if (buffer.byteLength > MAX_REMOTE_VIDEO_BYTES) {
    throw new Error('That clip is too large to edit with Flow (25 MB max, 10 seconds max).');
  }

  return { data: arrayBufferToBase64(buffer), mimeType: response.headers.get('content-type') || 'video/mp4' };
}

async function higgsfield(body: any, keys: Keys) {
  if (!keys.higgsfieldId || !keys.higgsfieldSecret) {
    return json({ error: 'Add your Higgsfield API key ID and secret in Studio settings.' }, 401);
  }

  const auth = higgsfieldAuthHeader(keys.higgsfieldId, keys.higgsfieldSecret);

  if (body.action === 'status') {
    if (!isValidRequestId(String(body.requestId))) {
      return json({ error: 'Invalid request id.' }, 400);
    }

    const response = await fetch(`${HIGGSFIELD_BASE_URL}/requests/${body.requestId}/status`, {
      headers: { Authorization: auth, Accept: 'application/json' },
    });

    if (!response.ok) {
      return json({ error: await readError(response) }, response.status);
    }

    return json(await response.json());
  }

  const endpoint = String(body.endpoint ?? '');

  if (!isValidHiggsfieldEndpoint(endpoint)) {
    return json({ error: 'Invalid Higgsfield model endpoint.' }, 400);
  }

  let payload: Record<string, unknown>;

  try {
    payload = buildHiggsfieldBody(body.input as HiggsfieldInput);
  } catch (error) {
    return json({ error: (error as Error).message }, 400);
  }

  const response = await fetch(`${HIGGSFIELD_BASE_URL}/${endpoint}`, {
    method: 'POST',
    headers: { Authorization: auth, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    return json({ error: await readError(response) }, response.status);
  }

  return json(await response.json());
}

async function flow(body: any, keys: Keys) {
  if (!keys.gemini) {
    return json({ error: 'Add your Google Gemini API key in Studio settings (Flow runs on Gemini Omni).' }, 401);
  }

  const input = body.input as FlowInput & { videoUrl?: string };

  try {
    if (!input.video && input.videoUrl && !input.previousInteractionId) {
      input.video = await fetchRemoteVideo(input.videoUrl);
    }

    const payload = buildFlowBody(input);

    const response = await fetch(FLOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': keys.gemini },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return json({ error: await readError(response) }, response.status);
    }

    const result = (await response.json()) as { id?: string; status?: string };
    const video = extractFlowVideo(result);

    if (!video) {
      return json({ error: 'Gemini returned no video. Try rephrasing the prompt.', status: result.status }, 502);
    }

    let data = video.data;

    // Large outputs come back as a Files API URI: download it here so the key never reaches the browser.
    if (!data && video.uri) {
      const uri = new URL(video.uri);

      if (uri.hostname !== 'generativelanguage.googleapis.com') {
        return json({ error: 'Unexpected video location returned by Gemini.' }, 502);
      }

      const downloadUrl = uri.pathname.includes(':download')
        ? uri.toString()
        : `${uri.origin}${uri.pathname}:download?alt=media`;

      const file = await fetch(downloadUrl, { headers: { 'x-goog-api-key': keys.gemini } });

      if (!file.ok) {
        return json({ error: await readError(file) }, file.status);
      }

      data = arrayBufferToBase64(await file.arrayBuffer());
    }

    return json({ id: result.id, status: result.status ?? 'completed', video: { data, mimeType: video.mimeType } });
  } catch (error) {
    return json({ error: (error as Error).message }, 400);
  }
}

async function videoAction({ request, context }: ActionFunctionArgs) {
  const body = (await request.json().catch(() => null)) as any;

  if (!body || (body.engine !== 'higgsfield' && body.engine !== 'flow')) {
    return json({ error: 'Unknown video engine.' }, 400);
  }

  const keys = readKeys(request, context);

  if (body.action === 'keys') {
    return json({ higgsfield: Boolean(keys.higgsfieldId && keys.higgsfieldSecret), flow: Boolean(keys.gemini) });
  }

  return body.engine === 'higgsfield' ? higgsfield(body, keys) : flow(body, keys);
}

export const action = withSecurity(videoAction, { allowedMethods: ['POST'], rateLimit: false });
