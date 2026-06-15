"use client";

import React from "react";
import { AnimatePresence } from "framer-motion";
import ArenaShell from "@/components/arena/ArenaShell";
import ArenaHUD from "@/components/arena/ArenaHUD";
import GrammarLockPro from "@/components/arena/GrammarLockPro";
import PowerUps from "@/components/arena/PowerUps";
import LiveFeed from "@/components/arena/LiveFeed";
import ScoreCardModal from "@/components/arena/ScoreCardModal";
import ProfileModal from "@/components/arena/ProfileModal";
import { computeFinalScore } from "@/lib/scoring";
import type { ArenaSentenceResult, ScoreBreakdown } from "@/types/arena";
import { useSearchParams } from "next/navigation";

export default function ArenaPage() {
  const params = useSearchParams();
  const roomId = params.get("roomId") || undefined;
  const [started, setStarted] = React.useState(false);
  const [duration, setDuration] = React.useState<number>(60);
  const [timeLeft, setTimeLeft] = React.useState<number>(60);
  const [hearts, setHearts] = React.useState<number>(3);
  const [score, setScore] = React.useState<number>(0);
  const [combo, setCombo] = React.useState<number>(1);
  const [streak, setStreak] = React.useState<number>(0);
  const [volume, setVolume] = React.useState<number>(0.8);
  const [openProfile, setOpenProfile] = React.useState(false);
  const [showScore, setShowScore] = React.useState(false);
  const [results, setResults] = React.useState<ArenaSentenceResult[]>([]);
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    if (!started || paused) return;
    let id: number;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTimeLeft((t) => {
        const nt = Math.max(0, t - dt);
        if (nt === 0) {
          setStarted(false);
          setShowScore(true);
        }
        return nt;
      });
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [started, paused]);

  const onResult = (r: ArenaSentenceResult) => {
    setResults((arr) => [...arr, r]);
    setScore((s) => s + r.scoreDelta);
    if (r.acceptance === "exact") {
      setCombo((c) => Math.min(2.0, +(c + 0.1).toFixed(1)));
      setStreak((st) => Math.min(1, st + 0.12));
    } else if (r.acceptance === "wrong") {
      setHearts((h) => Math.max(0, h - 1));
      setStreak((st) => Math.max(0, st - 0.08));
    }
  };

  const onHint = () => {
    // Mock side effect only
  };

  const onSlowTime = () => {
    setTimeLeft((t) => t + 5);
  };

  const onCleanse = () => {
    // Mock cleanse
  };

  const breakdown: ScoreBreakdown = computeFinalScore({
    sentences: results,
    roundRemainingSeconds: Math.floor(timeLeft),
    roundTotalSeconds: duration,
    hintsUsed: 0,
    comboMultiplier: combo,
  });

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0b1020] to-[#0e1328] text-white">
      <ArenaShell
        duration={duration}
        onChangeDuration={setDuration}
        started={started}
        timeLeft={timeLeft}
        onOpenProfile={() => setOpenProfile(true)}
        onStart={() => {
          setScore(0);
          setCombo(1);
          setStreak(0);
          setResults([]);
          setHearts(3);
          setTimeLeft(duration);
          setPaused(false);
          setStarted(true);
        }}
      />

      <main className="max-w-6xl mx-auto p-4 grid md:grid-cols-3 gap-4">
        <section className="md:col-span-2 space-y-4">
          <ArenaHUD
            timeLeft={Math.floor(timeLeft)}
            hearts={hearts}
            score={score}
            combo={combo}
            streak={streak}
            onPause={() => setPaused(true)}
            ping={undefined}
            volume={volume}
            setVolume={setVolume}
            duration={duration}
            setDuration={(d) => { setDuration(d); if (!started) setTimeLeft(d); }}
            running={started && !paused && timeLeft > 0 && hearts > 0}
            paused={paused}
            onStart={() => {
              setScore(0);
              setCombo(1);
              setStreak(0);
              setResults([]);
              setHearts(3);
              setTimeLeft(duration);
              setPaused(false);
              setStarted(true);
            }}
            onResume={() => setPaused(false)}
          />
          <GrammarLockPro disabled={false} onResult={onResult} onHint={onHint} />
          <PowerUps onPower={(p) => {
            if (!started) return;
            if (paused) return;
            if (p === "hint") onHint();
            if (p === "slow") onSlowTime();
            if (p === "cleanse") onCleanse();
          }} />
        </section>
        <aside className="md:col-span-1">
          <LiveFeed score={score} combo={combo} />
        </aside>
      </main>

      <AnimatePresence>
        {showScore && (
          <ScoreCardModal open={showScore} onClose={() => setShowScore(false)} breakdown={breakdown} onSubmit={() => setShowScore(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openProfile && (
          <ProfileModal open={openProfile} onClose={() => setOpenProfile(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
