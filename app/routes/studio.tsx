import type { MetaFunction } from 'react-router';
import { ClientOnly } from 'remix-utils/client-only';
import { Header } from '~/components/header/Header';
import { VideoStudio } from '~/components/studio/VideoStudio.client';

export const meta: MetaFunction = () => [{ title: 'Video Studio | Ouroboros' }];

export default function Studio() {
  return (
    <div className="flex h-full w-full flex-col bg-[#050505]">
      <Header />
      <div className="min-h-0 flex-1">
        <ClientOnly fallback={<div className="p-6 text-sm text-white/60">Loading studio…</div>}>
          {() => <VideoStudio />}
        </ClientOnly>
      </div>
    </div>
  );
}
