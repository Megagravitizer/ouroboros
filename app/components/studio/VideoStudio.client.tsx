import { Download, Film, KeyRound, Loader2, Pencil, Sparkles, Trash2, Upload, Wand2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { base64ToBlob, deleteClip, fileToBase64, loadClips, saveClip, type Clip } from './clipStore';
import { getApiKeysFromCookies } from '~/components/chat/APIKeyManager';
import { setSecureCookie } from '~/lib/api/secure-cookies';
import {
  FLOW_ASPECT_RATIOS,
  FLOW_MODEL,
  FLOW_RESOLUTIONS,
  HIGGSFIELD_MODELS,
  isValidHiggsfieldEndpoint,
  type VideoEngine,
  type VideoMode,
} from '~/lib/video/providers';
import { classNames } from '~/utils/classNames';

const MODES: { id: VideoMode; label: string; hint: string }[] = [
  { id: 'text', label: 'Generate', hint: 'Text to video' },
  { id: 'image', label: 'Animate', hint: 'Image to video' },
  { id: 'edit', label: 'Edit', hint: 'Change an existing clip' },
  { id: 'extend', label: 'Extend', hint: 'Continue a clip' },
];

const field =
  'w-full rounded-md border border-white/15 bg-[#0b0b0b] px-3 py-2 text-sm text-white outline-none placeholder:text-white/35 focus:border-white';

const label = 'text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60';

const ghostButton =
  'inline-flex appearance-none items-center justify-center gap-2 rounded-md border border-white/20 bg-transparent px-3 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-40';
const solidButton =
  'inline-flex appearance-none items-center justify-center gap-2 rounded-md border border-white bg-white px-4 py-2.5 text-sm font-bold uppercase tracking-widest text-black hover:bg-[#d9d9d9] disabled:opacity-40';

function newId() {
  return `clip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

async function callVideoApi(body: unknown) {
  const response = await fetch('/api/video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as any;

  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`);
  }

  return data;
}

function findHiggsfieldVideoUrl(data: any): string | undefined {
  return (
    data?.video?.url ||
    data?.output?.video?.url ||
    data?.videos?.[0]?.url ||
    data?.output?.url ||
    data?.result?.video?.url ||
    undefined
  );
}

export function VideoStudio() {
  const [engine, setEngine] = useState<VideoEngine>('higgsfield');
  const [mode, setMode] = useState<VideoMode>('text');
  const [prompt, setPrompt] = useState('');
  const [hfModelId, setHfModelId] = useState(HIGGSFIELD_MODELS[0].id);
  const [customEndpoint, setCustomEndpoint] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [endImageUrl, setEndImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(5);
  const [resolution, setResolution] = useState('720p');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [audio, setAudio] = useState(true);
  const [clips, setClips] = useState<Clip[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showKeys, setShowKeys] = useState(false);
  const [keyStatus, setKeyStatus] = useState({ higgsfield: false, flow: false });
  const [busy, setBusy] = useState(false);
  const objectUrls = useRef(new Map<string, string>());

  const hfModel = HIGGSFIELD_MODELS.find((model) => model.id === hfModelId) ?? HIGGSFIELD_MODELS[0];
  const selected = clips.find((clip) => clip.id === selectedId) ?? null;

  const urlFor = useCallback((clip: Clip) => {
    if (clip.remoteUrl) {
      return clip.remoteUrl;
    }

    if (!clip.blob) {
      return undefined;
    }

    let url = objectUrls.current.get(clip.id);

    if (!url) {
      url = URL.createObjectURL(clip.blob);
      objectUrls.current.set(clip.id, url);
    }

    return url;
  }, []);

  const refreshKeyStatus = useCallback(async () => {
    try {
      setKeyStatus(await callVideoApi({ engine: 'flow', action: 'keys' }));
    } catch {
      // ignore
    }
  }, []);

  const upsert = useCallback((clip: Clip) => {
    setClips((current) => {
      const exists = current.some((item) => item.id === clip.id);
      return exists ? current.map((item) => (item.id === clip.id ? clip : item)) : [clip, ...current];
    });
    void saveClip(clip);
  }, []);

  const poll = useCallback(
    async (clip: Clip) => {
      let current = clip;

      for (let attempt = 0; attempt < 240; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 3000 : 5000));

        try {
          const data = await callVideoApi({ engine: 'higgsfield', action: 'status', requestId: current.requestId });
          const status = String(data?.status ?? '').toLowerCase();

          if (status === 'completed') {
            const url = findHiggsfieldVideoUrl(data);
            current = url
              ? { ...current, status: 'completed', remoteUrl: url }
              : { ...current, status: 'failed', error: 'Finished but no video URL was returned.' };
            upsert(current);
            toast.success('Higgsfield clip ready');

            return;
          }

          if (['failed', 'nsfw', 'cancelled', 'canceled', 'error'].includes(status)) {
            current = { ...current, status: 'failed', error: data?.error || `Generation ${status}.` };
            upsert(current);

            return;
          }

          if (current.status !== 'in_progress' && status && status !== 'queued') {
            current = { ...current, status: 'in_progress' };
            upsert(current);
          }
        } catch (error) {
          current = { ...current, status: 'failed', error: (error as Error).message };
          upsert(current);

          return;
        }
      }
    },
    [upsert],
  );

  useEffect(() => {
    void refreshKeyStatus();
    void loadClips().then((stored) => {
      setClips(stored);
      setSelectedId(stored.find((clip) => clip.status === 'completed')?.id ?? null);
      stored
        .filter(
          (clip) =>
            clip.engine === 'higgsfield' && clip.requestId && clip.status !== 'completed' && clip.status !== 'failed',
        )
        .forEach((clip) => void poll(clip));
    });

    const urls = objectUrls.current;

    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    // Keep options valid when switching engines.
    if (engine === 'flow') {
      if (!FLOW_RESOLUTIONS.includes(resolution)) {
        setResolution('720p');
      }

      if (!FLOW_ASPECT_RATIOS.includes(aspectRatio)) {
        setAspectRatio('16:9');
      }
    } else if (!hfModel.resolutions.includes(resolution)) {
      setResolution('720p');
    }
  }, [engine, hfModelId]);

  const endpoint = useMemo(() => {
    if (engine !== 'higgsfield') {
      return '';
    }

    return customEndpoint.trim() || hfModel.endpoints[mode] || '';
  }, [engine, customEndpoint, hfModel, mode]);

  const sourceHint = useMemo(() => {
    if (mode !== 'edit' && mode !== 'extend') {
      return '';
    }

    if (videoFile && engine === 'flow') {
      return `Uploaded: ${videoFile.name}`;
    }

    if (videoUrl.trim()) {
      return 'Using the pasted video link';
    }

    if (selected?.status === 'completed') {
      return `Using selected clip: "${selected.prompt.slice(0, 48)}"`;
    }

    return 'Select a finished clip below, paste a link, or upload one.';
  }, [mode, videoFile, videoUrl, selected, engine]);

  const generate = async () => {
    if (!prompt.trim() && mode !== 'image') {
      toast.error('Write a prompt first.');
      return;
    }

    setBusy(true);

    const base: Clip = {
      id: newId(),
      engine,
      mode,
      model: engine === 'flow' ? FLOW_MODEL : endpoint,
      prompt: prompt.trim() || '(animate image)',
      status: 'queued',
      createdAt: Date.now(),
      parentId: (mode === 'edit' || mode === 'extend') && selected ? selected.id : undefined,
    };

    try {
      if (engine === 'higgsfield') {
        if (!isValidHiggsfieldEndpoint(endpoint)) {
          throw new Error(`This model has no "${mode}" workflow. Pick Seedance 2.5 or enter an endpoint.`);
        }

        let sourceUrl = videoUrl.trim();

        if (!sourceUrl && (mode === 'edit' || mode === 'extend')) {
          if (selected?.remoteUrl) {
            sourceUrl = selected.remoteUrl;
          } else if (selected) {
            throw new Error(
              'Higgsfield can only edit clips that have a public link (Higgsfield clips). Paste a link instead.',
            );
          }
        }

        const data = await callVideoApi({
          engine: 'higgsfield',
          action: 'submit',
          endpoint,
          input: {
            mode,
            prompt,
            imageUrl: imageUrl.trim(),
            endImageUrl: endImageUrl.trim(),
            videoUrl: sourceUrl,
            duration,
            resolution,
            aspectRatio: hfModel.aspectRatios?.includes(aspectRatio) ? aspectRatio : undefined,
            generateAudio: audio,
          },
        });

        const clip: Clip = { ...base, requestId: data.request_id, status: 'queued' };
        upsert(clip);
        setSelectedId(clip.id);
        toast.info('Sent to Higgsfield. It will appear when ready.');
        void poll(clip);
      } else {
        const input: Record<string, unknown> = { mode, prompt, aspectRatio, resolution };

        if (mode === 'image') {
          if (!imageFile) {
            throw new Error('Upload an image to animate.');
          }

          input.image = { data: await fileToBase64(imageFile), mimeType: imageFile.type || 'image/png' };
        }

        if (mode === 'edit' || mode === 'extend') {
          if (videoFile) {
            input.video = { data: await fileToBase64(videoFile), mimeType: videoFile.type || 'video/mp4' };
          } else if (videoUrl.trim()) {
            input.videoUrl = videoUrl.trim();
          } else if (selected?.engine === 'flow' && selected.interactionId) {
            input.previousInteractionId = selected.interactionId;
          } else if (selected?.remoteUrl) {
            input.videoUrl = selected.remoteUrl;
          } else if (selected?.blob) {
            input.video = { data: await fileToBase64(selected.blob), mimeType: selected.blob.type || 'video/mp4' };
          } else {
            throw new Error('Pick a clip to edit, paste a link, or upload a video (10 s max).');
          }
        }

        const pending: Clip = { ...base, status: 'in_progress' };
        upsert(pending);
        setSelectedId(pending.id);
        toast.info('Flow (Gemini Omni) is rendering. This can take a minute or two.');

        try {
          const data = await callVideoApi({ engine: 'flow', action: 'generate', input });
          const blob = base64ToBlob(data.video.data, data.video.mimeType || 'video/mp4');
          upsert({ ...pending, status: 'completed', blob, interactionId: data.id });
          toast.success('Flow clip ready');
        } catch (error) {
          upsert({ ...pending, status: 'failed', error: (error as Error).message });
          throw error;
        }
      }
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const removeClip = (clip: Clip) => {
    setClips((current) => current.filter((item) => item.id !== clip.id));
    void deleteClip(clip.id);

    const url = objectUrls.current.get(clip.id);

    if (url) {
      URL.revokeObjectURL(url);
      objectUrls.current.delete(clip.id);
    }

    if (selectedId === clip.id) {
      setSelectedId(null);
    }
  };

  const startEditing = (clip: Clip) => {
    setSelectedId(clip.id);
    setVideoUrl('');
    setVideoFile(null);
    setMode('edit');
    setPrompt('');

    if (clip.engine === 'flow' && !clip.remoteUrl) {
      setEngine('flow');
    }
  };

  const engineReady = engine === 'higgsfield' ? keyStatus.higgsfield : keyStatus.flow;
  const resolutions = engine === 'flow' ? FLOW_RESOLUTIONS : hfModel.resolutions;
  const aspectRatios = engine === 'flow' ? FLOW_ASPECT_RATIOS : (hfModel.aspectRatios ?? []);
  const showAspect = mode === 'text' || (engine === 'flow' && mode === 'image');
  const showDuration = engine === 'higgsfield' && mode !== 'edit';

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[#050505] text-white lg:flex-row">
      {/* Controls */}
      <aside className="flex w-full shrink-0 flex-col gap-5 overflow-y-auto border-b border-white/10 p-5 lg:w-[400px] lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-black uppercase tracking-[0.3em]">Video Studio</h1>
          <button type="button" className={ghostButton} onClick={() => setShowKeys(true)}>
            <KeyRound className="h-4 w-4" /> Keys
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/15 p-1">
          {(
            [
              ['higgsfield', 'Higgsfield'],
              ['flow', 'Flow · Gemini Omni'],
            ] as const
          ).map(([id, text]) => (
            <button
              key={id}
              type="button"
              onClick={() => setEngine(id)}
              className={classNames(
                'appearance-none rounded-md px-3 py-2 text-xs font-bold uppercase tracking-widest',
                engine === id ? 'bg-white text-black' : 'bg-transparent text-white/70 hover:text-white',
              )}
            >
              {text}
            </button>
          ))}
        </div>

        {!engineReady && (
          <button
            type="button"
            onClick={() => setShowKeys(true)}
            className="appearance-none rounded-md border border-dashed border-white/30 bg-transparent p-3 text-left text-xs text-white/80 hover:border-white"
          >
            {engine === 'higgsfield'
              ? 'Add your Higgsfield API key to start. Get it at console.higgsfield.ai.'
              : 'Add a Google Gemini API key to start. Flow has no public API, so Ouroboros uses Gemini Omni Flash, the same Google video model family.'}
          </button>
        )}

        <div className="grid grid-cols-4 gap-1">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.hint}
              onClick={() => setMode(item.id)}
              className={classNames(
                'appearance-none rounded-md border px-2 py-2 text-xs font-semibold',
                mode === item.id
                  ? 'border-white bg-white text-black'
                  : 'border-white/15 bg-transparent text-white/80 hover:border-white/50',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {engine === 'higgsfield' && (
          <label className="flex flex-col gap-1.5">
            <span className={label}>Model</span>
            <select className={field} value={hfModelId} onChange={(event) => setHfModelId(event.target.value)}>
              {HIGGSFIELD_MODELS.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </select>
            <input
              className={classNames(field, 'text-xs')}
              placeholder={`Advanced: endpoint path (default ${hfModel.endpoints[mode] ?? 'n/a'})`}
              value={customEndpoint}
              onChange={(event) => setCustomEndpoint(event.target.value)}
            />
          </label>
        )}

        <label className="flex flex-col gap-1.5">
          <span className={label}>
            {mode === 'edit' ? 'What should change?' : mode === 'extend' ? 'What happens next?' : 'Prompt'}
          </span>
          <textarea
            className={classNames(field, 'min-h-[110px] resize-y')}
            placeholder={
              mode === 'edit'
                ? 'e.g. Make it night time, add rain and neon reflections'
                : 'e.g. Slow dolly through a ruined temple, a serpent coils around a pillar, cinematic, volumetric light'
            }
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
        </label>

        {mode === 'image' &&
          (engine === 'higgsfield' ? (
            <div className="flex flex-col gap-2">
              <span className={label}>Start image (public URL)</span>
              <input
                className={field}
                placeholder="https://..."
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
              />
              <input
                className={field}
                placeholder="End frame URL (optional)"
                value={endImageUrl}
                onChange={(event) => setEndImageUrl(event.target.value)}
              />
            </div>
          ) : (
            <FilePicker label="Image to animate" accept="image/*" file={imageFile} onChange={setImageFile} />
          ))}

        {(mode === 'edit' || mode === 'extend') && (
          <div className="flex flex-col gap-2">
            <span className={label}>Source clip</span>
            <p className="text-xs text-white/60">{sourceHint}</p>
            <input
              className={field}
              placeholder="Or paste a public video link (https://...)"
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
            />
            {engine === 'flow' && (
              <FilePicker label="Or upload (10 s max)" accept="video/*" file={videoFile} onChange={setVideoFile} />
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className={label}>Resolution</span>
            <select className={field} value={resolution} onChange={(event) => setResolution(event.target.value)}>
              {resolutions.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          {showAspect && aspectRatios.length > 0 && (
            <label className="flex flex-col gap-1.5">
              <span className={label}>Aspect</span>
              <select className={field} value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value)}>
                {aspectRatios.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          )}
          {showDuration && (
            <label className="flex flex-col gap-1.5">
              <span className={label}>Seconds: {duration}</span>
              <input
                type="range"
                min={4}
                max={hfModel.maxDuration}
                value={duration}
                onChange={(event) => setDuration(Number(event.target.value))}
                className="accent-white"
              />
            </label>
          )}
          {engine === 'higgsfield' && (
            <label className="flex items-center gap-2 text-sm text-white/80">
              <input
                type="checkbox"
                checked={audio}
                onChange={(event) => setAudio(event.target.checked)}
                className="accent-white"
              />
              Generate audio
            </label>
          )}
        </div>

        <button type="button" className={solidButton} disabled={busy} onClick={() => void generate()}>
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : mode === 'edit' ? (
            <Wand2 className="h-4 w-4" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {mode === 'edit' ? 'Apply edit' : mode === 'extend' ? 'Extend clip' : 'Generate'}
        </button>
      </aside>

      {/* Viewer + timeline */}
      <section className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-[320px] flex-1 items-center justify-center p-6">
          {selected ? (
            <ClipViewer clip={selected} url={urlFor(selected)} />
          ) : (
            <div className="flex flex-col items-center gap-3 text-center text-white/50">
              <img src="/ouroboros.svg" alt="" className="h-28 w-28 opacity-80" />
              <p className="max-w-sm text-sm">
                Generate a clip, then keep editing it. Every version stays in the timeline below.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
            <Film className="h-3.5 w-3.5" /> Timeline · {clips.length} clip{clips.length === 1 ? '' : 's'}
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {clips.length === 0 && <p className="text-xs text-white/40">No clips yet.</p>}
            {clips.map((clip) => {
              const url = urlFor(clip);

              return (
                <div
                  key={clip.id}
                  className={classNames(
                    'group flex w-[210px] shrink-0 flex-col overflow-hidden rounded-md border bg-[#0b0b0b]',
                    clip.id === selectedId ? 'border-white' : 'border-white/15',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(clip.id)}
                    className="relative aspect-video w-full appearance-none bg-black p-0"
                  >
                    {clip.status === 'completed' && url ? (
                      <video src={url} muted preload="metadata" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-xs text-white/60">
                        {clip.status === 'failed' ? 'Failed' : <Loader2 className="h-5 w-5 animate-spin" />}
                      </span>
                    )}
                    <span className="absolute left-1.5 top-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-white">
                      {clip.engine === 'flow' ? 'Flow' : 'Higgsfield'} · {clip.mode}
                    </span>
                  </button>
                  <div className="flex items-center gap-1 p-2">
                    <span className="flex-1 truncate text-xs text-white/80" title={clip.prompt}>
                      {clip.prompt}
                    </span>
                    {clip.status === 'completed' && (
                      <>
                        <IconAction label="Edit this clip" onClick={() => startEditing(clip)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </IconAction>
                        <a
                          href={url}
                          download={`ouroboros-${clip.id}.mp4`}
                          target="_blank"
                          rel="noreferrer"
                          title="Download"
                          className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </>
                    )}
                    <IconAction label="Delete" onClick={() => removeClip(clip)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconAction>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {showKeys && (
        <KeysDialog
          onClose={() => {
            setShowKeys(false);
            void refreshKeyStatus();
          }}
        />
      )}
    </div>
  );
}

function ClipViewer({ clip, url }: { clip: Clip; url?: string }) {
  if (clip.status === 'failed') {
    return (
      <div className="max-w-lg rounded-md border border-white/20 p-5 text-sm">
        <p className="mb-1 font-bold uppercase tracking-widest">Generation failed</p>
        <p className="text-white/70">{clip.error}</p>
      </div>
    );
  }

  if (clip.status !== 'completed' || !url) {
    return (
      <div className="flex flex-col items-center gap-3 text-white/70">
        <img src="/ouroboros.svg" alt="" className="h-20 w-20 animate-spin [animation-duration:6s]" />
        <p className="text-sm uppercase tracking-[0.25em]">{clip.status === 'queued' ? 'Queued' : 'Rendering'}</p>
        <p className="max-w-md text-center text-xs text-white/50">{clip.prompt}</p>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-5xl flex-col gap-2">
      <video
        key={url}
        src={url}
        controls
        autoPlay
        loop
        className="max-h-[62vh] w-full rounded-md border border-white/10 bg-black"
      />
      <p className="text-xs text-white/60">
        <span className="font-semibold uppercase tracking-widest text-white">
          {clip.engine === 'flow' ? 'Flow' : 'Higgsfield'}
        </span>{' '}
        · {clip.model} · {clip.prompt}
      </p>
    </div>
  );
}

function FilePicker({
  label: text,
  accept,
  file,
  onChange,
}: {
  label: string;
  accept: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <label className={classNames(ghostButton, 'cursor-pointer')}>
        <Upload className="h-4 w-4" /> {text}
        <input
          type="file"
          accept={accept}
          className="hidden"
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        />
      </label>
      {file && (
        <span className="flex min-w-0 items-center gap-1 text-xs text-white/70">
          <span className="truncate">{file.name}</span>
          <button
            type="button"
            aria-label="Remove file"
            className="appearance-none bg-transparent p-0.5 text-white/60"
            onClick={() => onChange(null)}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      )}
    </div>
  );
}

function IconAction({
  label: text,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={text}
      aria-label={text}
      onClick={onClick}
      className="appearance-none rounded bg-transparent p-1 text-white/70 hover:bg-white/10 hover:text-white"
    >
      {children}
    </button>
  );
}

function KeysDialog({ onClose }: { onClose: () => void }) {
  const existing = getApiKeysFromCookies();
  const [hfId, setHfId] = useState(existing.HIGGSFIELD_API_KEY_ID ?? '');
  const [hfSecret, setHfSecret] = useState(existing.HIGGSFIELD_API_KEY_SECRET ?? '');
  const [gemini, setGemini] = useState(existing.GEMINI_API_KEY ?? '');

  const save = () => {
    const keys = { ...getApiKeysFromCookies() };

    const set = (name: string, value: string) => {
      if (value.trim()) {
        keys[name] = value.trim();
      } else {
        delete keys[name];
      }
    };
    set('HIGGSFIELD_API_KEY_ID', hfId);
    set('HIGGSFIELD_API_KEY_SECRET', hfSecret);
    set('GEMINI_API_KEY', gemini);
    setSecureCookie('apiKeys', JSON.stringify(keys), { expires: 365 });
    toast.success('Keys saved');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-lg border border-white/20 bg-[#0b0b0b] p-5 text-white">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-[0.25em]">Studio keys</h2>
          <IconAction label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconAction>
        </div>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className={label}>Higgsfield key ID</span>
            <input
              className={field}
              value={hfId}
              onChange={(event) => setHfId(event.target.value)}
              autoComplete="off"
            />
            <span className={label}>Higgsfield key secret</span>
            <input
              className={field}
              type="password"
              value={hfSecret}
              onChange={(event) => setHfSecret(event.target.value)}
              autoComplete="new-password"
            />
            <a
              href="https://console.higgsfield.ai"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-white underline"
            >
              Create a key at console.higgsfield.ai
            </a>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className={label}>Google Gemini API key (for Flow)</span>
            <input
              className={field}
              type="password"
              value={gemini}
              onChange={(event) => setGemini(event.target.value)}
              autoComplete="new-password"
            />
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-white underline"
            >
              Create a key at aistudio.google.com/apikey
            </a>
          </div>
          <p className="text-xs text-white/50">
            Keys stay in this browser and are only sent to your own Ouroboros server, which calls Higgsfield and Google
            for you.
          </p>
          <button type="button" className={solidButton} onClick={save}>
            Save keys
          </button>
        </div>
      </div>
    </div>
  );
}
