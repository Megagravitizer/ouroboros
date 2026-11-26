import { describe, expect, it } from 'vitest';
import {
  FLOW_MODEL,
  HIGGSFIELD_MODELS,
  buildFlowBody,
  buildHiggsfieldBody,
  extractFlowVideo,
  higgsfieldAuthHeader,
  isValidHiggsfieldEndpoint,
  isValidRequestId,
} from './providers';

describe('Higgsfield', () => {
  it('uses Key id:secret auth, not Bearer', () => {
    expect(higgsfieldAuthHeader('abc', 'xyz')).toBe('Key abc:xyz');
  });

  it('only accepts vendor/model/workflow endpoint paths', () => {
    expect(isValidHiggsfieldEndpoint('bytedance/seedance-2.5/video-edit')).toBe(true);
    expect(isValidHiggsfieldEndpoint('../../evil')).toBe(false);
    expect(isValidHiggsfieldEndpoint('https://evil.com/a/b')).toBe(false);
    expect(isValidRequestId('abc-123_DEF')).toBe(true);
    expect(isValidRequestId('../x')).toBe(false);
  });

  it('builds a text-to-video body with only allowed fields', () => {
    const body = buildHiggsfieldBody({
      mode: 'text',
      prompt: ' a serpent ',
      duration: 99,
      resolution: '1080p',
      aspectRatio: '9:16',
      generateAudio: false,
    });
    expect(body).toEqual({
      prompt: 'a serpent',
      duration: 30,
      resolution: '1080p',
      aspect_ratio: '9:16',
      generate_audio: false,
    });
  });

  it('requires a public video URL for edits and never sends duration', () => {
    expect(() => buildHiggsfieldBody({ mode: 'edit', prompt: 'make it night' })).toThrow(/public video URL/);

    const body = buildHiggsfieldBody({
      mode: 'edit',
      prompt: 'make it night',
      videoUrl: 'https://cdn.x/a.mp4',
      duration: 8,
    });
    expect(body).toMatchObject({ video_url: 'https://cdn.x/a.mp4', prompt: 'make it night' });
    expect(body).not.toHaveProperty('duration');
  });

  it('maps image-to-video fields', () => {
    const body = buildHiggsfieldBody({
      mode: 'image',
      prompt: '',
      imageUrl: 'https://x/a.png',
      endImageUrl: 'https://x/b.png',
    });
    expect(body).toEqual({ image_url: 'https://x/a.png', end_image_url: 'https://x/b.png' });
  });

  it('Seedance 2.5 covers every studio mode', () => {
    expect(Object.keys(HIGGSFIELD_MODELS[0].endpoints).sort()).toEqual(['edit', 'extend', 'image', 'text']);
  });
});

describe('Flow (Gemini Omni)', () => {
  it('sends plain text for text-to-video', () => {
    const body = buildFlowBody({ mode: 'text', prompt: 'drone shot', aspectRatio: '9:16', resolution: '1080p' });
    expect(body).toEqual({
      model: FLOW_MODEL,
      input: 'drone shot',
      response_format: { type: 'video', aspect_ratio: '9:16', resolution: '1080p' },
    });
  });

  it('inlines the image before the prompt for image-to-video', () => {
    const body = buildFlowBody({
      mode: 'image',
      prompt: 'animate',
      image: { data: 'AAA', mimeType: 'image/png' },
    }) as any;
    expect(body.input[0]).toEqual({ type: 'image', data: 'AAA', mime_type: 'image/png' });
    expect(body.input[1]).toEqual({ type: 'text', text: 'animate' });
  });

  it('uses previous_interaction_id for conversational edits', () => {
    const body = buildFlowBody({ mode: 'edit', prompt: 'make it rain', previousInteractionId: 'v1_abc' });
    expect(body).toMatchObject({ previous_interaction_id: 'v1_abc', input: 'make it rain' });
  });

  it('marks uploaded-video edits with the edit task', () => {
    const body = buildFlowBody({ mode: 'edit', prompt: 'b&w', video: { data: 'VVV', mimeType: 'video/mp4' } }) as any;
    expect(body.generation_config).toEqual({ video_config: { task: 'edit' } });
    expect(body.input[0].type).toBe('video');
  });

  it('drops unsupported options', () => {
    const body = buildFlowBody({ mode: 'text', prompt: 'x', aspectRatio: '21:9', resolution: '8k' }) as any;
    expect(body.response_format).toEqual({ type: 'video' });
  });

  it('finds the video in a raw Interactions response', () => {
    const response = {
      id: 'v1_1',
      status: 'completed',
      steps: [
        { type: 'user_input' },
        { type: 'model_output', content: [{ type: 'video', mime_type: 'video/mp4', data: 'BASE64' }] },
      ],
    };
    expect(extractFlowVideo(response)).toEqual({ data: 'BASE64', uri: undefined, mimeType: 'video/mp4' });
    expect(extractFlowVideo({ steps: [{ type: 'text', text: 'no video' }] })).toBeUndefined();
  });
});
