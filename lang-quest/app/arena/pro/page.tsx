"use client";

import React from "react";
import { AnimatePresence } from "framer-motion";
import ArenaShell from "@/components/arena/ArenaShell";
import ArenaHUD from "@/components/arena/ArenaHUD";
import GrammarLockPro from "@/components/arena/GrammarLockPro";
import LiveFeed from "@/components/arena/LiveFeed";
import PowerUps from "@/components/arena/PowerUps";
import ScoreCardModal from "@/components/arena/ScoreCardModal";
import ProfileModal from "@/components/arena/ProfileModal";
import { computeFinalScore } from "@/lib/scoring";
import type { ArenaSentenceResult, ScoreBreakdown } from "@/types/arena";

export default function ArenaProPage() {
  const [started, setStarted] = React.useState(false);
  const [duration, setDuration] = React.useState<number>(90);
  const [timeLeft, setTimeLeft] = React.useState<number>(90);
  const [hearts, setHearts] = React.useState<number>(3);
  const [score, setScore] = React.useState<number>(0);
  const [combo, setCombo] = React.useState<number>(1);
  const [streak, setStreak] = React.useState<number>(0);
  const [volume, setVolume] = React.useState<number>(0.8);
  const [events, setEvents] = React.useState<string[]>([]);
  const [hintsUsed, setHintsUsed] = React.useState<number>(0);
  const [openProfile, setOpenProfile] = React.useState(false);
  const [showScore, setShowScore] = React.useState(false);
  const [results, setResults] = React.useState<ArenaSentenceResult[]>([]);

  React.useEffect(() => {
    if (!started) return;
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
  }, [started]);

  const pushEvent = (e: string) => setEvents((arr) => [e, ...arr].slice(0, 12));

  const onSentenceResult = (r: ArenaSentenceResult) => {
    setResults((arr) => [...arr, r]);
    setScore((s) => s + r.scoreDelta);
    if (r.acceptance === "exact") {
      setCombo((c) => Math.min(2.0, +(c + 0.1).toFixed(1)));
      setStreak((st) => Math.min(1, st + 0.12));
      pushEvent(`✅ +${r.scoreDelta} ${r.text.slice(0, 40)}`);
    } else if (r.acceptance === "near") {
      pushEvent(`🟡 +${r.scoreDelta} (near) ${r.text.slice(0, 40)}`);
    } else {
      setStreak((st) => Math.max(0, st - 0.08));
      pushEvent(`❌ 0 ${r.text.slice(0, 40)}`);
    }
  };

  const onHint = () => {
    setHintsUsed((h) => h + 1);
    pushEvent("💡 Hint used");
  };

  const onCleanse = () => pushEvent("🧹 Cleanse applied");
  const onSlowTime = () => pushEvent("🐢 Slow Time");

  const breakdown: ScoreBreakdown = computeFinalScore({
    sentences: results,
    roundRemainingSeconds: Math.floor(timeLeft),
    roundTotalSeconds: duration,
    hintsUsed,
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
          setEvents([]);
          setResults([]);
          setHintsUsed(0);
          setHearts(3);
          setTimeLeft(duration);
          setStarted(true);
        }}
      />

      <main className="max-w-6xl mx-auto p-4 grid md:grid-cols-3 gap-4">
        <section className="md:col-span-2 space-y-4">
          <ArenaHUD
            hearts={hearts}
            score={score}
            combo={combo}
            streak={streak}
            timeLeft={Math.floor(timeLeft)}
            ping={undefined}
            onPause={() => {}}
            volume={volume}
            setVolume={setVolume}
          />
          <GrammarLockPro disabled={!started} onResult={onSentenceResult} onHint={onHint} />
          <PowerUps onPower={(p) => {
            if (!started) return;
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
          <ScoreCardModal
            open={showScore}
            onClose={() => setShowScore(false)}
            breakdown={breakdown}
            onSubmit={() => {
              // TODO: POST /api/arena/submit
              setShowScore(false);
            }}
          />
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
