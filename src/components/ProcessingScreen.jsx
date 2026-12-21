import React, { useEffect, useState } from 'react';
import { Film } from 'lucide-react';

const FACTS = [
  'The Lumière brothers held the first paid public film screening on 28 December 1895 in a Paris café.',
  'Alam Ara (1931) was India’s first talkie; Kalidas, the first Tamil talkie, followed the same year.',
  'Kollywood takes its name from Kodambakkam, the Chennai neighbourhood that anchored Tamil film studios.',
  'Trailers are called trailers because they originally ran after the main feature.',
  'Film runs at 24 frames per second, a standard settled on in the late 1920s with sound.',
  'An IMAX 15/70 film frame is roughly ten times the area of a standard 35mm frame.',
  '4DX seats move and the room adds wind, mist and scents in sync with the action.',
  'Dolby Atmos treats sounds as objects in 3D space, not fixed channels, so a helicopter can really fly overhead.',
  'The Jazz Singer (1927) is widely credited as the first feature-length film with synchronized dialogue.',
  'Popcorn became a cinema staple during the Great Depression because it was cheap and filling.',
  'Concessions are a major share of theatre profit, which is why that combo is priced the way it is.',
  'Many cinema designers put the ideal seat about two-thirds of the way back, dead centre.',
  'India produces well over a thousand feature films a year across dozens of languages.',
  'The Wilhelm scream, a stock sound effect, has turned up in hundreds of films.',
  'Intermission was a fixture of Indian theatres long before multiplexes made it a snack run.',
];

const STATUS = [
  'Squinting at seat numbers',
  'Hunting for the convenience fee',
  'Checking if that was IMAX or just “large”',
  'Counting your late-night shows',
  'Deciding what your popcorn says about you',
  'Rewinding the reel',
  'Measuring how far from the screen you sat',
  'Calculating your cost per hour of escapism',
];

export default function ProcessingScreen({ progress }) {
  const { current = 1, total = 1 } = progress || {};
  const [factIdx, setFactIdx] = useState(() => Math.floor(Math.random() * FACTS.length));

  useEffect(() => {
    const id = setInterval(() => setFactIdx((i) => (i + 1) % FACTS.length), 5500);
    return () => clearInterval(id);
  }, []);

  const pct = Math.max(6, Math.round((Math.max(0, current - 1) / Math.max(1, total)) * 100));

  return (
    <div className="max-w-xl mx-auto min-h-[70vh] flex flex-col items-center justify-center text-center gap-6 py-10">
      <div className="relative">
        <div className="w-20 h-20 bg-[#b8ff2c] text-black border-4 border-black shadow-hard-black-lg flex items-center justify-center">
          <Film className="w-9 h-9 animate-spin" style={{ animationDuration: '2.4s' }} />
        </div>
        <span className="absolute -top-2 -right-2 px-1.5 py-0.5 bg-[#ff4d9d] text-white font-mono-tech text-[9px] font-bold border-2 border-black rotate-6">
          LIVE
        </span>
      </div>

      <div className="space-y-1">
        <h1 className="font-display text-3xl sm:text-4xl leading-[0.9]">
          THREADING THE <span className="text-[#b8ff2c]">PROJECTOR</span>
        </h1>
        <p className="font-mono-tech text-xs text-white/70">
          {STATUS[(current - 1) % STATUS.length]}… ticket {Math.min(current, total)} of {total}
        </p>
      </div>

      <div className="w-full max-w-sm">
        <div className="h-3 bg-white/10 border-2 border-white/25 overflow-hidden">
          <div
            className="h-full bg-[#b8ff2c] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setFactIdx((i) => (i + 1) % FACTS.length)}
        className="w-full max-w-md text-left bg-white/5 border-2 border-white/15 p-4 space-y-1.5 hover:border-[#b8ff2c]/60 transition-colors"
      >
        <div className="font-mono-tech text-[10px] font-bold text-[#ffd166] uppercase tracking-wider">
          Now showing · Cinema fact
        </div>
        <p key={factIdx} className="animate-slide-enter font-mono-tech text-[13px] leading-relaxed text-[#fff8eb]">
          {FACTS[factIdx]}
        </p>
        <div className="font-mono-tech text-[9px] text-white/45">Tap for another</div>
      </button>
    </div>
  );
}
