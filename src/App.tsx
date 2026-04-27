import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Gamepad2, RotateCcw, Music } from 'lucide-react';

const TRACKS = [
  {
    id: 1,
    title: "Neon Nights (AI Gen)",
    artist: "CyberSynth",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    color: "bg-neon-cyan/20 border-neon-cyan text-neon-cyan"
  },
  {
    id: 2,
    title: "Synthetic Dreams (AI Gen)",
    artist: "Auto-Tuned",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    color: "bg-neon-pink/20 border-neon-pink text-neon-pink"
  },
  {
    id: 3,
    title: "Cybernetic Pulse (AI Gen)",
    artist: "Neural Nexus",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-15.mp3",
    color: "bg-neon-purple/20 border-neon-purple text-neon-purple"
  }
];

const GRID_SIZE = 20;
const CANVAS_SIZE = 400;
const TILE_SIZE = CANVAS_SIZE / GRID_SIZE;
const INITIAL_SNAKE = [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }];
const INITIAL_DIR = { x: 0, y: -1 };
const INITIAL_SPEED = 120;

export default function App() {
  // Game State
  const [snake, setSnake] = useState<{ x: number, y: number }[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<{ x: number, y: number }>({ x: 15, y: 5 });
  const [dir, setDir] = useState<{ x: number, y: number }>(INITIAL_DIR);
  // Use ref to avoid rapid reverse turn suicides within one tick
  const currentDirRef = useRef(INITIAL_DIR);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isGameStarted, setIsGameStarted] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Music State
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // --- AUDIO LOGIC ---
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio(TRACKS[trackIdx].url);
      audioRef.current.loop = false;
    }

    const audio = audioRef.current;
    
    const updateProgress = () => setProgress(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration);
    const handleEnded = () => nextTrack();

    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', updateProgress);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [trackIdx]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(e => {
            console.error("Audio playback paused by browser:", e);
            setIsPlaying(false);
        });
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, trackIdx]);

  const togglePlay = () => setIsPlaying(!isPlaying);
  
  const nextTrack = useCallback(() => {
    audioRef.current?.pause();
    const nextIdx = (trackIdx + 1) % TRACKS.length;
    setTrackIdx(nextIdx);
    if (audioRef.current) {
      audioRef.current.src = TRACKS[nextIdx].url;
      audioRef.current.currentTime = 0;
      if (isPlaying) {
         audioRef.current.play().catch(() => setIsPlaying(false));
      }
    }
  }, [trackIdx, isPlaying]);

  const prevTrack = () => {
    audioRef.current?.pause();
    const prevIdx = trackIdx === 0 ? TRACKS.length - 1 : trackIdx - 1;
    setTrackIdx(prevIdx);
    if (audioRef.current) {
      audioRef.current.src = TRACKS[prevIdx].url;
      audioRef.current.currentTime = 0;
      if (isPlaying) {
         audioRef.current.play().catch(() => setIsPlaying(false));
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    setProgress(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const formatTime = (timeInSeconds: number) => {
    if (isNaN(timeInSeconds)) return "0:00";
    const m = Math.floor(timeInSeconds / 60);
    const s = Math.floor(timeInSeconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // --- SNAKE LOGIC ---
  const spawnFood = (currentSnake: {x: number, y: number}[]) => {
    let newFood;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      // Make sure food doesn't spawn on snake
      // eslint-disable-next-line no-loop-func
      if (!currentSnake.some(s => s.x === newFood.x && s.y === newFood.y)) {
        break;
      }
    }
    setFood(newFood);
  };

  const startGame = () => {
    setSnake(INITIAL_SNAKE);
    setDir(INITIAL_DIR);
    currentDirRef.current = INITIAL_DIR;
    setScore(0);
    setIsGameOver(false);
    setIsGameStarted(true);
    spawnFood(INITIAL_SNAKE);
    // Focus a hidden input or canvas? Window keydown works anywhere as long as input isn't focused
    canvasRef.current?.focus();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isGameStarted || isGameOver) return;
      
      // Prevent scrolling when playing
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
      }

      const cd = currentDirRef.current;
      if (e.key === 'ArrowUp' && cd.y !== 1) setDir({ x: 0, y: -1 });
      else if (e.key === 'ArrowDown' && cd.y !== -1) setDir({ x: 0, y: 1 });
      else if (e.key === 'ArrowLeft' && cd.x !== 1) setDir({ x: -1, y: 0 });
      else if (e.key === 'ArrowRight' && cd.x !== -1) setDir({ x: 1, y: 0 });
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isGameStarted, isGameOver]);

  useEffect(() => {
    if (!isGameStarted || isGameOver) return;

    const moveSnake = () => {
      setSnake(prev => {
        const head = prev[0];
        const newHead = { x: head.x + dir.x, y: head.y + dir.y };
        currentDirRef.current = dir;

        // Wall collision
        if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
          setIsGameOver(true);
          return prev;
        }

        // Self collision
        if (prev.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
          setIsGameOver(true);
          return prev;
        }

        const newSnake = [newHead, ...prev];

        // Food collision
        if (newHead.x === food.x && newHead.y === food.y) {
          setScore(s => {
            const newScore = s + 10;
            setHighScore(h => Math.max(h, newScore));
            return newScore;
          });
          spawnFood(newSnake);
        } else {
          newSnake.pop();
        }

        return newSnake;
      });
    };

    const speed = Math.max(50, INITIAL_SPEED - Math.floor(score / 50) * 5);
    const intervalId = setInterval(moveSnake, speed);
    return () => clearInterval(intervalId);
  }, [dir, isGameStarted, isGameOver, food, score]);

  // --- RENDER CANVAS ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear board
    ctx.fillStyle = '#050505'; // theme bg
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw Grid (subtle dot grid style)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let i = 0; i <= CANVAS_SIZE; i += TILE_SIZE) {
      for (let j = 0; j <= CANVAS_SIZE; j += TILE_SIZE) {
        ctx.fillRect(i, j, 1, 1);
      }
    }

    // Draw Food (Geometric square)
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#ff00ff'; // neon pink
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(
      food.x * TILE_SIZE + 2,
      food.y * TILE_SIZE + 2,
      TILE_SIZE - 4,
      TILE_SIZE - 4
    );

    // Draw Snake (Geometric green)
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#39ff14'; // neon green
    ctx.fillStyle = '#39ff14';
    
    snake.forEach((seg, i) => {
      // Head slightly brighter
      if (i === 0) {
        ctx.fillStyle = '#fff';
      } else {
        ctx.fillStyle = `rgba(57, 255, 20, ${Math.max(0.2, 1 - (i / snake.length))})`;
      }
      
      ctx.fillRect(
        seg.x * TILE_SIZE + 1,
        seg.y * TILE_SIZE + 1,
        TILE_SIZE - 2,
        TILE_SIZE - 2
      );
    });
    
    // Reset shadow for performance
    ctx.shadowBlur = 0;
    
  }, [snake, food]);

  const currentTrack = TRACKS[trackIdx];

  return (
    <div className="w-screen h-screen bg-[#050505] text-white flex flex-col overflow-hidden font-sans border-8 border-[#111] select-none">
      
      {/* Header Section */}
      <header className="h-16 flex items-center justify-between px-4 md:px-8 border-b border-[#222] bg-[#0a0a0a] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 md:w-8 md:h-8 bg-gradient-to-br from-[#00f3ff] to-[#ff00ff] rounded-sm shadow-[0_0_15px_rgba(0,243,255,0.5)]"></div>
          <h1 className="text-lg md:text-xl font-bold tracking-tighter italic uppercase">
            Neon Synth <span className="text-[#00f3ff]">Snake</span>
          </h1>
        </div>
        <div className="flex items-center gap-4 md:gap-12">
          <div className="flex flex-col items-end hidden md:flex">
             <span className="text-[10px] uppercase tracking-widest text-[#666]">Game Mode</span>
             <span className="text-[#39ff14] font-mono text-sm">ULTRA-VIBE 2.0</span>
          </div>
          <div className="bg-[#111] px-4 md:px-6 py-1 border border-[#333] rounded-full flex gap-3 h-8 items-center">
             <span className="text-[10px] md:text-xs uppercase text-[#888] hidden sm:block">High Score</span>
             <span className="font-mono text-base md:text-lg text-[#ff00ff]">{highScore.toString().padStart(6, '0')}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* Left Panel: Music Library */}
        <aside className="w-64 lg:w-80 border-r border-[#222] bg-[#080808] flex-col p-4 md:p-6 shrink-0 z-10 overflow-y-auto hidden md:flex">
          <h2 className="text-[10px] md:text-xs uppercase tracking-[0.2em] text-[#444] mb-6 font-bold">Playlist Selection</h2>
          <div className="space-y-4">
            {TRACKS.map((track, i) => (
              <div 
                key={track.id}
                onClick={() => { setTrackIdx(i); setIsPlaying(true); }}
                className={`p-3 md:p-4 border-l-4 flex items-center justify-between group cursor-pointer transition-all ${
                  trackIdx === i 
                    ? 'bg-[#111] border-[#00f3ff]' 
                    : 'bg-transparent border-transparent opacity-50 hover:opacity-100 hover:border-[#222]'
                }`}
              >
                <div>
                  <div className={`text-sm font-bold truncate ${trackIdx === i ? 'text-[#00f3ff]' : ''}`}>{track.title}</div>
                  <div className="text-[10px] text-[#666] uppercase truncate">{track.artist}</div>
                </div>
                {trackIdx === i && isPlaying && (
                  <div className="w-2 h-2 rounded-full bg-[#00f3ff] shadow-[0_0_8px_#00f3ff] animate-pulse shrink-0 ml-2"></div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-auto border-t border-[#222] pt-6">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-[10px] uppercase text-[#444]">
                <span>CPU Sync</span>
                <span>98.2%</span>
              </div>
              <div className="w-full h-1 bg-[#222]">
                <div className="w-[98%] h-full bg-[#39ff14]"></div>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Panel: Snake Game */}
        <section className="flex-1 bg-[#0a0a0a] flex items-center justify-center relative min-w-0 p-4">
          {/* Grid Pattern Overlay */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "20px 20px" }}></div>
          
          {/* Game Window */}
          <div className="relative border-2 md:border-4 border-[#222] shadow-[0_0_50px_rgba(0,0,0,1)] bg-[#050505] w-full max-w-[500px] aspect-square mx-auto">
             <canvas 
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              tabIndex={0}
              className="bg-[#050505] outline-none cursor-crosshair block w-full h-full"
            />
            
            {/* Score Counter Overlay */}
            {isGameStarted && !isGameOver && (
               <div className="absolute top-2 right-2 md:top-4 md:right-4 text-right pointer-events-none">
                 <div className="text-[10px] text-[#444] uppercase tracking-widest drop-shadow-md">Score</div>
                 <div className="text-2xl md:text-4xl font-mono text-[#00f3ff] leading-none drop-shadow-lg">{score.toString().padStart(4, '0')}</div>
               </div>
            )}

            {/* Start/GameOver Overlays */}
            {(!isGameStarted || isGameOver) && (
              <div className="absolute inset-0 bg-[#0a0a0a]/90 flex flex-col items-center justify-center backdrop-blur-sm z-10 border border-[#222]">
                {isGameOver ? (
                   <>
                     <h2 className="text-lg md:text-2xl font-bold tracking-[0.2em] text-[#ff00ff] uppercase mb-2">System Failure</h2>
                     <p className="font-mono text-[#444] text-xs mb-8">SCORE_LOG: <span className="text-[#39ff14] text-lg">{score.toString().padStart(4, '0')}</span></p>
                     <button 
                       onClick={startGame}
                       className="border border-[#00f3ff] px-6 py-2 text-[10px] uppercase tracking-widest text-[#00f3ff] hover:bg-[#00f3ff] hover:text-black transition-colors"
                     >
                       Reboot Sequence
                     </button>
                     <p className="text-[#333] font-mono text-[10px] mt-6 hidden sm:block">[PRESS W,A,S,D OR ARROWS]</p>
                   </>
                ) : (
                  <>
                     <h2 className="text-base md:text-xl font-bold tracking-[0.1em] text-[#00f3ff] uppercase mb-6 flex items-center gap-2">
                       <Gamepad2 className="w-5 h-5" /> Initialize Simulator
                     </h2>
                     <button 
                       onClick={startGame}
                       className="border border-[#39ff14] px-8 py-3 text-xs uppercase tracking-widest text-[#39ff14] hover:bg-[#39ff14] hover:text-black transition-all shadow-[0_0_15px_rgba(57,255,20,0.2)] hover:shadow-[0_0_25px_rgba(57,255,20,0.4)]"
                     >
                       Execute Run
                     </button>
                     <p className="text-[#333] font-mono text-[10px] mt-6 hidden sm:block">[PRESS W,A,S,D OR ARROWS]</p>
                  </>
                )}
              </div>
            )}
          </div>
        </section>
        
        {/* Right Panel: Visualizer (Decorative, as in design) */}
        <aside className="w-24 border-l border-[#222] bg-[#080808] flex-col items-center py-10 gap-1 hidden lg:flex">
          {[60, 40, 80, 50, 70, 30].map((h, i) => (
             <div key={i} className="w-1 h-24 lg:h-32 bg-[#111] relative overflow-hidden flex-shrink-0">
               <div className="absolute bottom-0 w-full bg-gradient-to-t from-[#00f3ff] to-[#ff00ff] transition-all duration-300" style={{height: isPlaying ? `${h}%` : '5%'}}></div>
             </div>
          ))}
          <span className="mt-8 text-[10px] text-[#444] font-mono [writing-mode:vertical-rl] rotate-180 tracking-[0.3em]">FREQUENCY RESPONSE</span>
        </aside>

      </main>

      {/* Footer: Music Controls */}
      <footer className="h-20 md:h-24 bg-[#0a0a0a] border-t border-[#222] px-4 md:px-10 flex items-center shrink-0 justify-between">
        
        {/* Left Footer: Track Info */}
        <div className="flex items-center gap-3 md:gap-6 w-1/3">
          <div className="w-10 h-10 md:w-12 md:h-12 bg-[#111] border border-[#333] flex items-center justify-center shrink-0">
            <div className={`w-5 h-5 md:w-6 md:h-6 rounded-sm ${trackIdx%3===0 ? 'bg-[#00f3ff]' : trackIdx%3===1 ? 'bg-[#ff00ff]' : 'bg-[#9d00ff]'}`}></div>
          </div>
          <div className="hidden sm:block overflow-hidden flex-1">
            <div className="text-[10px] md:text-xs font-bold truncate">{currentTrack.title}</div>
            <div className="text-[8px] md:text-[10px] text-[#666] uppercase truncate">AI Generation Active</div>
          </div>
        </div>

        {/* Center Footer: Controls */}
        <div className="flex flex-col items-center w-auto md:w-1/3 gap-2 md:gap-3">
          <div className="flex items-center gap-6 md:gap-8">
            <button onClick={prevTrack} className="opacity-40 hover:opacity-100 transition-opacity p-2">
              <svg className="w-3 h-3 md:w-4 md:h-4 fill-white" viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>
            </button>
            <button onClick={togglePlay} className="w-10 h-10 md:w-12 md:h-12 rounded-full border-2 border-[#00f3ff] flex items-center justify-center shadow-[0_0_15px_rgba(0,243,255,0.3)] hover:bg-[#00f3ff]/10 transition-all shrink-0">
              {isPlaying ? (
                 <svg className="w-4 h-4 md:w-5 md:h-5 fill-[#00f3ff]" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
              ) : (
                 <svg className="w-4 h-4 md:w-5 md:h-5 fill-[#00f3ff] translate-x-0.5" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
              )}
            </button>
            <button onClick={nextTrack} className="opacity-40 hover:opacity-100 transition-opacity p-2">
              <svg className="w-3 h-3 md:w-4 md:h-4 fill-white" viewBox="0 0 24 24"><path d="m6 18 8.5-6L6 6zM16 6h2v12h-2z"/></svg>
            </button>
          </div>
          
          {/* Progress Bar */}
          <div className="w-full flex items-center gap-3 opacity-50 hover:opacity-100 transition-opacity">
            <span className="text-[8px] md:text-[10px] font-mono text-[#444] min-w-[32px] hidden sm:block text-right">{formatTime(progress)}</span>
            <div className="w-24 sm:flex-1 h-1 bg-[#111] relative border-y border-transparent hover:border-[#222]">
              <input
                 type="range" min={0} max={duration || 0} value={progress} onChange={handleSeek}
                 className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              <div 
                 className="absolute left-0 top-0 h-full bg-[#00f3ff] shadow-[0_0_10px_#00f3ff] pointer-events-none"
                 style={{ width: `${(progress / (duration || 1)) * 100}%` }}
              ></div>
            </div>
            <span className="text-[8px] md:text-[10px] font-mono text-[#444] min-w-[32px] hidden sm:block">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right Footer: Volume */}
        <div className="w-1/3 flex justify-end gap-6 md:gap-12">
          <div className="flex flex-col items-end opacity-50 hover:opacity-100 transition-opacity">
            <span className="text-[8px] md:text-[10px] uppercase text-[#444] mb-1 hidden sm:block">Volume</span>
            <div className="relative flex items-center h-6 md:h-4 cursor-pointer gap-2">
               <span onClick={() => setIsMuted(!isMuted)}>
                  {isMuted || volume === 0 ? <VolumeX className="w-3 h-3 text-[#444]" /> : <Volume2 className="w-3 h-3 text-[#39ff14]" />}
               </span>
               <div className="relative flex items-center w-12 md:w-auto h-full">
                 <input
                   type="range" min={0} max={1} step={0.01} value={isMuted ? 0 : volume} onChange={(e) => {setVolume(Number(e.target.value)); setIsMuted(false);}}
                   className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                 />
                 <div className="flex gap-1">
                   {Array.from({length: 5}).map((_, i) => (
                      <div key={i} className={`w-1 md:w-1.5 h-2 md:h-2.5 ${(!isMuted && volume > i * 0.2) ? 'bg-[#39ff14]' : 'bg-[#222]'}`}></div>
                   ))}
                 </div>
               </div>
            </div>
          </div>
        </div>

      </footer>
    </div>
  );
}
