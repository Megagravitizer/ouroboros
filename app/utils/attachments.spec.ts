import { describe, expect, it } from 'vitest';
import {
  ATTACH_BLOCK_REGEX,
  buildAttachmentMessage,
  isImageFile,
  isTextFile,
  prepareAttachment,
  safeUploadName,
} from './attachments';

const file = (name: string, type: string, body: BlobPart = 'x') => new File([body], name, { type });

describe('attachments', () => {
  it('classifies html, code and data files as text', () => {
    expect(isTextFile(file('loop.html', 'text/html'))).toBe(true);
    expect(isTextFile(file('data.json', 'application/json'))).toBe(true);
    expect(isTextFile(file('script.tsx', ''))).toBe(true);
    expect(isTextFile(file('clip.mp4', 'video/mp4'))).toBe(false);
    expect(isTextFile(file('doc.pdf', 'application/pdf'))).toBe(false);
  });

  it('treats svg as text, not as a vision image', () => {
    expect(isImageFile(file('logo.svg', 'image/svg+xml'))).toBe(false);
    expect(isImageFile(file('photo.png', 'image/png'))).toBe(true);
  });

  it('makes safe project file names', () => {
    expect(safeUploadName('../../etc/passwd')).toBe('passwd');
    expect(safeUploadName('loop and line (21).html')).toBe('loop-and-line-_21_.html');
    expect(safeUploadName('C:\\Users\\x\\.env')).toBe('env');
  });

  it('includes the full text of an html file, fenced so it cannot break out', async () => {
    const html = '<h1>Loop & Line</h1>\n```\nnot a fence escape\n```';
    const prepared = await prepareAttachment(file('site.html', 'text/html', html));
    const message = buildAttachmentMessage([prepared]);

    expect(prepared.kind).toBe('text');
    expect(prepared.projectPath).toBe('uploads/site.html');
    expect(message).toContain(html);
    expect(message).toContain('````html');
    expect(message).toContain('📎 site.html');
  });

  it('saves binaries as bytes and only describes them', async () => {
    const prepared = await prepareAttachment(file('reel.mp4', 'video/mp4', new Uint8Array([0, 1, 2, 3])));
    expect(prepared.kind).toBe('binary');
    expect(prepared.content).toBeInstanceOf(Uint8Array);
    expect(buildAttachmentMessage([prepared])).toContain('saved in the project at uploads/reel.mp4');
  });

  it('hides the details from the chat bubble but keeps the file list', async () => {
    const prepared = await prepareAttachment(file('notes.md', 'text/markdown', '# hi'));
    const visible = `fix this${buildAttachmentMessage([prepared])}`.replace(ATTACH_BLOCK_REGEX, '');
    expect(visible.trim()).toBe('fix this\n\n📎 notes.md');
  });

  it('rejects files over 50 MB', async () => {
    const big = file('huge.bin', 'application/octet-stream');
    Object.defineProperty(big, 'size', { value: 60 * 1024 * 1024 });
    await expect(prepareAttachment(big)).rejects.toThrow(/larger than/);
  });
});
