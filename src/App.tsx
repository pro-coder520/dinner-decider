/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Utensils, MapPin } from 'lucide-react';

const SLICES = [
  "Jaja",
  "New Hall Amala",
  "Korede Spaghetti",
  "Faculty of Arts",
  "Cook Indomie"
];

const COLORS = [
  "#f43f5e", // rose-500
  "#f59e0b", // amber-500
  "#10b981", // emerald-500
  "#3b82f6", // blue-500
  "#a855f7", // purple-500
];

const TOTAL_SLICES = SLICES.length;
const ANGLE_PER_SLICE = 360 / TOTAL_SLICES;
const RADIUS = 150;

function Confetti() {
  return (
    <div className="absolute inset-0 pointer-events-none z-50 overflow-hidden">
      {Array.from({ length: 60 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-3 h-3 rounded-sm"
          style={{
            backgroundColor: COLORS[i % COLORS.length],
            left: '50%',
            top: '50%',
          }}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
          animate={{
            x: (Math.random() - 0.5) * window.innerWidth,
            y: (Math.random() - 0.5) * window.innerHeight,
            scale: Math.random() * 1.5 + 0.5,
            opacity: 0,
            rotate: Math.random() * 720
          }}
          transition={{ duration: 1.5 + Math.random() * 1.5, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

export default function App() {
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  
  const wheelRef = useRef<SVGGElement>(null);
  const rotationRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
  };

  const playTick = () => {
    if (!audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    
    // Safety check in case context is broken
    if (ctx.state !== 'running') return;
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(400, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.05);

    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  };

  const playWin = () => {
    if (!audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    
    const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 notes
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.type = 'sine';
      osc.frequency.value = freq;

      const startTime = ctx.currentTime + i * 0.1;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.2, startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.6);

      osc.start(startTime);
      osc.stop(startTime + 0.6);
    });
  };

  const startSpin = () => {
    if (isSpinning) return;
    
    initAudio();
    setIsSpinning(true);
    setWinner(null);

    const duration = 5000 + Math.random() * 2000; // between 5 and 7 seconds
    const initialRotation = rotationRef.current;
    
    // We want the wheel to spin between 5 and 10 times fully before stopping on a random rotation
    const spins = 5 + Math.floor(Math.random() * 5);
    const targetRotation = initialRotation + (spins * 360) + Math.floor(Math.random() * 360);

    let startTime: number | null = null;
    let lastTick = Math.floor(initialRotation / ANGLE_PER_SLICE);

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      let progress = elapsed / duration;

      if (progress > 1) progress = 1;

      // Cubic ease out function for realistic slow down
      const ease = 1 - Math.pow(1 - progress, 3);
      const currentRotation = initialRotation + (targetRotation - initialRotation) * ease;
      
      rotationRef.current = currentRotation;

      if (wheelRef.current) {
        wheelRef.current.style.transform = `rotate(${currentRotation}deg)`;
      }

      // Check boundary crossings for the tick sound
      const currentTick = Math.floor(currentRotation / ANGLE_PER_SLICE);
      if (currentTick > lastTick) {
        playTick();
        lastTick = currentTick;
      }

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        playWin();
        
        // Calculate the slice that landed beneath the top-fixed pointer!
        // The point at the very top corresponds to 360 - rotation % 360.
        const normalizedReciprocal = (360 - (currentRotation % 360)) % 360;
        const winningIndex = Math.floor(normalizedReciprocal / ANGLE_PER_SLICE);
        setWinner(SLICES[winningIndex]);
      }
    };

    animationFrameRef.current = requestAnimationFrame(animate);
  };

  const renderSlices = () => {
    return SLICES.map((slice, index) => {
      // Calculate start and end angles.
      // -90 is the top (12 o'clock) in SVG space (Math.cos/sin logic).
      // We subtract ANGLE_PER_SLICE / 2 so that the slice is perfectly centered at the top.
      const startAngle = -90 - (ANGLE_PER_SLICE / 2) + index * ANGLE_PER_SLICE;
      const endAngle = startAngle + ANGLE_PER_SLICE;

      const startX = RADIUS + RADIUS * Math.cos((startAngle * Math.PI) / 180);
      const startY = RADIUS + RADIUS * Math.sin((startAngle * Math.PI) / 180);

      const endX = RADIUS + RADIUS * Math.cos((endAngle * Math.PI) / 180);
      const endY = RADIUS + RADIUS * Math.sin((endAngle * Math.PI) / 180);

      const largeArcFlag = ANGLE_PER_SLICE <= 180 ? 0 : 1;
      const pathData = `M ${RADIUS} ${RADIUS} L ${startX} ${startY} A ${RADIUS} ${RADIUS} 0 ${largeArcFlag} 1 ${endX} ${endY} Z`;

      // Text mid angle
      const midAngle = -90 + index * ANGLE_PER_SLICE;
      const textRadius = RADIUS * 0.65; // Place text comfortably away from center
      const textX = RADIUS + textRadius * Math.cos((midAngle * Math.PI) / 180);
      const textY = RADIUS + textRadius * Math.sin((midAngle * Math.PI) / 180);

      return (
        <g key={slice}>
          <path d={pathData} fill={COLORS[index]} stroke="#ffffff" strokeWidth="3" />
          <text
            x={textX}
            y={textY}
            fill="#ffffff"
            fontSize="14"
            fontWeight="900"
            fontFamily="system-ui, sans-serif"
            textAnchor="middle"
            alignmentBaseline="middle"
            // Rotate the text to align perfectly with its radial spoke!
            transform={`rotate(${midAngle}, ${textX}, ${textY})`}
          >
            {slice}
          </text>
        </g>
      );
    });
  };

  return (
    <div className="fixed inset-0 bg-[#0f172a] overflow-hidden flex flex-col items-center justify-center font-sans text-white">
      <style>{`
        @keyframes floating {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        .animate-floating {
          animation: floating 6s ease-in-out infinite;
        }
      `}</style>
      
      {/* Background Orbs */}
      <div className="absolute inset-0 z-0 opacity-40 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-blue-600 blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-600 blur-[120px]"></div>
        <div className="absolute top-[20%] right-[10%] w-[30%] h-[30%] rounded-full bg-pink-500 blur-[100px]"></div>
      </div>

      <div className="relative z-10 flex flex-col items-center w-full max-w-2xl px-4">
        {/* Header */}
        <header className="mb-8 text-center">
          <h1 className="text-4xl sm:text-5xl font-black tracking-tighter uppercase italic text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400">
            UNILAG Food Roulette
          </h1>
          <p className="text-xs sm:text-sm font-medium tracking-[0.2em] uppercase opacity-60 mt-2">
            Where are we eating today?
          </p>
        </header>

        {/* Wheel Area */}
        <div className="relative group flex flex-col items-center">
          
          {/* Top Pointer */}
          <div 
            className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-4 z-30 w-8 h-10 bg-white shadow-xl" 
            style={{ clipPath: 'polygon(0% 0%, 100% 0%, 50% 100%)' }}
          ></div>

          {/* The Wheel Container */}
          <div className="relative w-[280px] h-[280px] sm:w-[480px] sm:h-[480px] rounded-full border-8 border-white/20 backdrop-blur-md shadow-[0_0_80px_rgba(0,0,0,0.5)] overflow-hidden animate-floating">
            <svg 
              viewBox="0 0 320 320" 
              className="w-full h-full block"
            >
              <g transform="translate(10, 10)">
                <g ref={wheelRef} style={{ transformOrigin: `${RADIUS}px ${RADIUS}px` }}>
                  {renderSlices()}
                </g>
              </g>
            </svg>
            
            {/* Center knob */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-white shadow-2xl z-20 flex items-center justify-center border-4 border-white/30 backdrop-blur-sm">
                <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-gray-900"></div>
              </div>
            </div>
          </div>

        </div>

        {/* Spin Button */}
        <button
          onClick={startSpin}
          disabled={isSpinning}
          className={`mt-12 px-8 sm:px-12 py-4 sm:py-5 bg-white text-black font-bold text-xl sm:text-2xl rounded-full shadow-[0_10px_30px_rgba(255,255,255,0.3)] uppercase tracking-widest backdrop-blur-md border border-white/50 transition-all ${
            isSpinning 
              ? 'opacity-50 cursor-not-allowed scale-95 shadow-none' 
              : 'hover:scale-105 active:scale-95 cursor-pointer'
          }`}
        >
          {isSpinning ? 'SPINNING...' : 'Spin The Wheel'}
        </button>

      </div>

      {/* Winner Modal */}
      <AnimatePresence>
        {winner && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xl"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
          >
            <Confetti />
            
            <motion.div
              className="text-center relative z-10 px-4"
              initial={{ scale: 0.8, y: 50, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.8, y: 50, opacity: 0, transition: { duration: 0.2 } }}
            >
              <p className="text-sm uppercase tracking-widest text-white/50 mb-2">The Universe has spoken</p>
              <h2 className="text-5xl sm:text-7xl font-black mb-8 text-white drop-shadow-lg">{winner}</h2>
              <button
                onClick={() => setWinner(null)}
                className="px-8 py-3 bg-white/10 border border-white/20 rounded-full text-white hover:bg-white/20 transition-all uppercase tracking-widest text-sm font-bold shadow-[0_0_20px_rgba(255,255,255,0.1)] cursor-pointer"
              >
                Try Again
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

