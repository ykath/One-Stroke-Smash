import { LEVELS } from '../src/game/levels';
import { PhysicsSim, starsForLevel } from '../src/game/physics';
import { FIXED_DT } from '../src/game/types';

type Result = {
  index: number;
  name: string;
  stable: boolean;
  stabilityNote: string;
  solved: boolean;
  stars: number;
  inkPct: number;
  ticks: number;
  failReason: string | null;
};

const results: Result[] = [];
let failures = 0;

for (const level of LEVELS) {
  // 1. Static stability check (3 seconds = 180 fixed ticks without player input)
  const stableSim = new PhysicsSim(level);
  const initialTargets = stableSim.targetsRemaining();
  const initialJades = stableSim.jadesRemaining();
  let earlyEvent = '';
  for (let i = 0; i < 180; i += 1) {
    const evs = stableSim.step(FIXED_DT);
    for (const ev of evs) {
      if (
        ev.type === 'tnt_blast' ||
        ev.type === 'target_smash' ||
        ev.type === 'target_out' ||
        ev.type === 'jade_broken' ||
        ev.type === 'break_glass'
      ) {
        earlyEvent = ev.type;
      }
    }
  }
  const stable =
    !earlyEvent &&
    stableSim.targetsRemaining() === initialTargets &&
    stableSim.jadesRemaining() === initialJades &&
    stableSim.maxBodySpeed() < 0.8;
  const stabilityNote = stable
    ? 'OK'
    : `event=${earlyEvent || 'none'} targets=${stableSim.targetsRemaining()}/${initialTargets} jades=${stableSim.jadesRemaining()}/${initialJades} maxV=${stableSim.maxBodySpeed().toFixed(2)}`;
  stableSim.destroy();

  // 2. Solution stroke verification (up to 9 seconds = 540 ticks)
  const solveSim = new PhysicsSim(level);
  const body = solveSim.dropStroke(level.solutionStroke);
  let ticks = 0;
  if (body) {
    for (let t = 0; t < 540; t += 1) {
      ticks = t + 1;
      solveSim.step(FIXED_DT);
      if (solveSim.phase !== 'play') break;
    }
  }
  const solved = solveSim.phase === 'won';
  const stars = solved ? starsForLevel(level, solveSim.inkRatio) : 0;
  const inkPct = Math.round(solveSim.inkRatio * 100);
  const failReason = solved
    ? null
    : solveSim.failReason ?? `targetsLeft=${solveSim.targetsRemaining()} jadesLeft=${solveSim.jadesRemaining()}`;
  solveSim.destroy();

  if (!stable || !solved || stars < 3) failures += 1;
  results.push({
    index: level.index,
    name: level.name,
    stable,
    stabilityNote,
    solved,
    stars,
    inkPct,
    ticks,
    failReason,
  });
}

console.log('\n=== One-Stroke Smash · 20-Level Headless Physics Verification ===\n');
for (const r of results) {
  const status = r.stable && r.solved && r.stars === 3 ? 'PASS' : 'FAIL';
  console.log(
    `[${status}] Lv.${String(r.index).padStart(2, '0')} ${r.name.padEnd(6, '　')} | stable: ${r.stabilityNote.padEnd(10)} | solved: ${String(r.solved).padEnd(5)} | ★${r.stars} (${r.inkPct}% ink) | ${r.ticks} ticks${r.failReason ? ` | ${r.failReason}` : ''}`,
  );
}

const passed = results.filter((r) => r.stable && r.solved && r.stars === 3).length;
console.log(`\nSummary: ${passed}/${results.length} levels passed stability + 3-star solution check.\n`);
if (failures > 0) process.exit(1);
