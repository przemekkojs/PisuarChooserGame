import { levelStats } from "./stats";
import { SCORING } from "../src/config";
import { shopPrice } from "../src/economy";
import type { Difficulty } from "../src/difficulty";

const ALL_MODES: Difficulty[] = ["easy", "medium", "hard"];

/** Parses `--mode easy|medium|hard` (or `--mode=...`); default: all three modes. */
export function parseModes(argv: string[]): Difficulty[] {
  const i = argv.findIndex((a) => a === "--mode" || a.startsWith("--mode="));
  if (i < 0) return ALL_MODES;
  const v = argv[i]!.includes("=") ? argv[i]!.split("=")[1] : argv[i + 1];
  if (!ALL_MODES.includes(v as Difficulty))
    throw new Error(`--mode must be easy|medium|hard, got ${v}`);
  return [v as Difficulty];
}

for (const mode of parseModes(process.argv.slice(2))) {
  console.log(`\n=== mode: ${mode} ===`);

  console.log(
    "lvl urin pers smel shy spl pair ooo wet pee timeMs  P(hit)  E[delta]  difficulty  underOcc plain% wet% pee% spl%",
  );
  for (let l = 1; l <= 60; l++) {
    const s = levelStats(l, undefined, mode);
    console.log(
      [
        String(s.level).padStart(3),
        String(s.urinals).padStart(4),
        String(s.persons).padStart(4),
        String(s.smelly).padStart(4),
        String(s.shy).padStart(3),
        String(s.splasher).padStart(3),
        String(s.pairs).padStart(4),
        String(s.outOfOrder).padStart(3),
        String(s.wet).padStart(3),
        String(s.pee).padStart(3),
        String(s.timeMs).padStart(6),
        s.pHit.toFixed(3).padStart(7),
        s.expDelta.toFixed(2).padStart(9),
        s.difficulty.toFixed(2).padStart(10),
        s.underOccupantPct.toFixed(2).padStart(9),
        s.plainPct.toFixed(2).padStart(6),
        s.wetPct.toFixed(2).padStart(4),
        s.peePct.toFixed(2).padStart(4),
        s.splasherPct.toFixed(2).padStart(4),
      ].join(" "),
    );
  }
}
console.log(
  `\nskip price=${shopPrice('skip', false)} SCORING.rewardBest=${SCORING.rewardBest}`,
);
