import { Reveal } from '../Reveal';
import { Img } from '@/components/Img';

export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-[80vh] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-wash lg:block">
        <Img src="https://images.unsplash.com/photo-1562349486-3355f0c8cefa?w=1200&h=1600&fit=crop&crop=faces,center&auto=format&q=80" sizes="50vw" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/20" />
        <p className="absolute bottom-10 start-10 font-display text-7xl text-white"><em>OTD</em></p>
      </div>
      <div className="flex items-center justify-center px-6 py-16">
        <Reveal className="w-full max-w-sm">
          <h1 className="mb-12 font-display text-5xl">{title}</h1>
          {children}
        </Reveal>
      </div>
    </div>
  );
}
