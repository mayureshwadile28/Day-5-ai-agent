import { Button } from '@/components/livekit/button';
import { CustomLogo } from './custom-logo';

interface WelcomeViewProps {
  startButtonText: string;
  onStartCall: () => void;
}

export const WelcomeView = ({
  startButtonText,
  onStartCall,
}: React.ComponentProps<'div'> & WelcomeViewProps) => {
  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">

      {/* Ambient Background Blobs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-400/10 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-teal-400/10 rounded-full blur-[120px] animate-pulse delay-1000" />
      </div>

      <div className="flex flex-col items-center gap-12 z-10">
        {/* Logo */}
        <div className="scale-150">
          <CustomLogo />
        </div>

        {/* Brand Name */}
        <div className="text-center space-y-4">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-blue-600 to-teal-500 drop-shadow-sm">
            Zoho SDR Agent
          </h1>
          <p className="text-slate-500 text-lg md:text-xl font-medium tracking-wide max-w-md mx-auto">
            Your intelligent assistant for Zoho products, pricing, and solutions.
          </p>
        </div>

        {/* Start Button */}
        <Button
          variant="primary"
          size="lg"
          onClick={onStartCall}
          className="h-16 px-12 text-xl rounded-full bg-gradient-to-r from-blue-600 to-teal-500 hover:from-blue-500 hover:to-teal-400 shadow-[0_10px_40px_-10px_rgba(37,99,235,0.4)] border-none transition-all duration-300 hover:scale-105"
        >
          {startButtonText}
        </Button>
      </div>

      {/* Footer */}
      <div className="fixed bottom-8 w-full flex justify-center">
        <div className="px-6 py-2 bg-white/40 backdrop-blur-md rounded-full border border-white/50 shadow-sm text-xs text-slate-500 uppercase tracking-widest font-semibold">
          Powered by LiveKit Agents & Gemini
        </div>
      </div>
    </div>
  );
};
