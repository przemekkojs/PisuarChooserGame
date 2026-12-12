import type { Board, CostWeights, OccupantKind } from './types';
import { DEFAULT_WEIGHTS } from './config';
import { pickReason } from './reason';
import type { PickReason } from './reason';
import type { Difficulty, DynamicKind } from './difficulty';
import { MODES, levelParams, startDifficultyLevel } from './difficulty';
import { generateBoard } from './generator';
import { createRng } from './rng';
import { evaluatePick, occupiedPenaltyMs } from './scoring';
import { applyEvent, copyBoard, planEvents, TELEGRAPH_MS } from './events';
import type { ScheduledEvent } from './events';
import { FREEZE_MS, SHOP } from './economy';
import type { PowerUpId, ShopItemId } from './economy';
import { GIFT_EVERY } from './gifts';
import { buyItem } from './inventory';
import type { Inventory } from './inventory';
import { hintIndices, mopBoard, plugsWeights } from './powerUps';

export type Phase = 'START' | 'DOOR_CLOSED' | 'PLAYING' | 'LEVEL_RESULT' | 'SUMMARY';

export type Command =
  | { type: 'startGame'; difficulty: Difficulty }
  | { type: 'openDoor' }
  | { type: 'pickUrinal'; index: number }
  | { type: 'tick'; dtMs: number }
  /** Alias of `usePowerUp skip`. */
  | { type: 'skipLevel' }
  | { type: 'nextLevel' }
  | { type: 'usePowerUp'; id: PowerUpId }
  /** Valid in any phase (also paused); in-run price when phase !== 'START'. */
  | { type: 'buy'; id: ShopItemId }
  | { type: 'acknowledgeSummary' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'endRun' };

export type GameEvent =
  | { type: 'DoorOpening' }
  | { type: 'LevelStarted'; board: Board; timeMs: number }
  | { type: 'PickedBest'; index: number; best: number[] }
  | { type: 'PickedWorse'; index: number; best: number[]; lost: number; reason: PickReason | null }
  | { type: 'PickedOccupied'; index: number; penaltyMs: number; occupant: OccupantKind }
  | { type: 'TimedOut' }
  | { type: 'PowerUpUsed'; id: PowerUpId }
  | { type: 'PowerUpUnavailable'; id: PowerUpId; reason: 'none' | 'used' | 'phase' }
  | { type: 'Bought'; id: ShopItemId; price: number }
  | { type: 'BuyDenied'; id: ShopItemId; price: number }
  | { type: 'FreezeEnded' }
  /** Pants used on the summary: the run goes on with the next board. */
  | { type: 'Continued' }
  /** A mystery box was earned (every GIFT_EVERY solved boards); total = boxes this run. */
  | { type: 'GiftWon'; total: number }
  | { type: 'NewRecord'; difficulty: Difficulty; level: number }
  | { type: 'Paused' }
  | { type: 'Resumed' }
  | { type: 'RunEnded' }
  | { type: 'Telegraphed'; id: number; kind: DynamicKind; index: number }
  | { type: 'Applied'; id: number; kind: DynamicKind; index: number; board: Board }
  | { type: 'Cancelled'; id: number };

export interface GameState {
  phase: Phase;
  difficulty: Difficulty;
  /** Levels solved by picking a free urinal (the UI shows playerLevel + 1). */
  playerLevel: number;
  /** Drives board parameters; +1 on every new board. */
  difficultyLevel: number;
  balance: number;
  board: Board;
  /** Always a multiple of 100 ms. */
  timeLeftMs: number;
  levelTimeMs: number;
  /** Power-ups owned. */
  inventory: Inventory;
  /** Power-ups used on the current board (each at most once per board). */
  usedThisBoard: PowerUpId[];
  /** Remaining freeze time; the clock and dynamic events stop while > 0. */
  frozenMs: number;
  /** Hinted urinals of the current board, or null. */
  hint: number[] | null;
  /** Nose plugs active on the current board: scoring and reasons use plugsWeights(). */
  plugs: boolean;
  /** Boards solved since the last mystery box (free-urinal picks only). */
  solvedSinceGift: number;
  /** Mystery boxes earned this run. */
  giftsWon: number;
  /** Stored record for the current difficulty. */
  record: number;
  /** True while the run is paused; all gameplay commands are ignored. */
  paused: boolean;
  /** True when the run ended by endRun (no Continue perk offered). */
  endedByPlayer: boolean;
  /** Dynamic events of the current level not applied yet, sorted by applyAtMs. */
  pending: ScheduledEvent[];
}

export interface Game {
  /** A fresh snapshot on every access; mutating it does not affect the game. */
  readonly state: Readonly<GameState>;
  dispatch(cmd: Command): GameEvent[];
}

export interface GameOptions {
  seed: number;
  balance: number;
  records: Record<Difficulty, number>;
  inventory: Inventory;
}

const TIMER_STEP_MS = 100;

export function createGame(opts: GameOptions): Game {
  const rng = createRng(opts.seed);
  const records: Record<Difficulty, number> = { ...opts.records };
  const s: GameState = {
    phase: 'START',
    difficulty: 'easy',
    playerLevel: 0,
    difficultyLevel: startDifficultyLevel('easy'),
    balance: Math.max(0, opts.balance),
    board: [],
    timeLeftMs: 0,
    levelTimeMs: 0,
    inventory: { ...opts.inventory },
    usedThisBoard: [],
    frozenMs: 0,
    hint: null,
    plugs: false,
    solvedSinceGift: 0,
    giftsWon: 0,
    record: records.easy,
    paused: false,
    endedByPlayer: false,
    pending: [],
  };
  let lastEventId = 0;
  const nextEventId = (): number => ++lastEventId;
  /** Sub-100 ms time accumulated by tick, not yet shown in timeLeftMs. */
  let tickRemainder = 0;

  function newBoard(difficultyLevel: number): GameEvent {
    const params = levelParams(difficultyLevel, s.difficulty);
    s.difficultyLevel = difficultyLevel;
    s.board = generateBoard(params, rng);
    s.levelTimeMs = params.timeMs;
    s.timeLeftMs = params.timeMs;
    tickRemainder = 0;
    s.pending = [];
    s.usedThisBoard = [];
    s.frozenMs = 0;
    s.hint = null;
    s.plugs = false;
    s.phase = 'DOOR_CLOSED';
    return { type: 'LevelStarted', board: copyBoard(s.board), timeMs: params.timeMs };
  }

  function timeOut(): GameEvent[] {
    s.timeLeftMs = 0;
    tickRemainder = 0;
    s.pending = [];
    s.phase = 'SUMMARY';
    return [{ type: 'TimedOut' }, ...endFreeze()];
  }

  /** Stops a running freeze when the board stops being played. */
  function endFreeze(): GameEvent[] {
    if (s.frozenMs <= 0) return [];
    s.frozenMs = 0;
    return [{ type: 'FreezeEnded' }];
  }

  const weights = (): CostWeights => (s.plugs ? plugsWeights() : DEFAULT_WEIGHTS);

  /**
   * Valid phases: pants only on a peed summary (SUMMARY && !endedByPlayer);
   * every other power-up only while the board is played (PLAYING). Never while paused.
   */
  function canUseNow(id: PowerUpId): boolean {
    if (s.paused) return false;
    if (id === 'pants') return s.phase === 'SUMMARY' && !s.endedByPlayer;
    return s.phase === 'PLAYING';
  }

  function usePowerUp(id: PowerUpId): GameEvent[] {
    if (!(id in s.inventory)) return [];
    if (!canUseNow(id)) return [{ type: 'PowerUpUnavailable', id, reason: 'phase' }];
    if (s.usedThisBoard.includes(id)) return [{ type: 'PowerUpUnavailable', id, reason: 'used' }];
    if (s.inventory[id] <= 0) return [{ type: 'PowerUpUnavailable', id, reason: 'none' }];
    s.inventory[id] -= 1;
    s.usedThisBoard.push(id);
    const ev: GameEvent[] = [{ type: 'PowerUpUsed', id }];
    switch (id) {
      case 'hint':
        s.hint = hintIndices(s.board, s.difficulty, weights());
        break;
      case 'skip':
        ev.push(...endFreeze(), newBoard(s.difficultyLevel + 1));
        break;
      case 'pants':
        ev.push({ type: 'Continued' }, newBoard(s.difficultyLevel + 1));
        break;
      case 'freeze1':
      case 'freeze2':
      case 'freeze3':
        s.frozenMs += FREEZE_MS[id];
        break;
      case 'plugs':
        s.plugs = true;
        refreshHint();
        break;
      case 'mop':
        ev.push(...mop());
        refreshHint();
        break;
      case 'cleaner':
        s.plugs = true;
        ev.push(...mop());
        refreshHint();
        break;
    }
    return ev;
  }

  /**
   * An active hint follows the board and the weights (plugs, mop, dynamic events),
   * so at least one hinted urinal is always a best one.
   */
  function refreshHint(): void {
    if (s.hint) s.hint = hintIndices(s.board, s.difficulty, weights());
  }

  /** Cleans wet floors and cancels planned mop events. */
  function mop(): GameEvent[] {
    s.board = mopBoard(s.board);
    const cancelled = s.pending.filter((e) => e.kind === 'mop');
    s.pending = s.pending.filter((e) => e.kind !== 'mop');
    return cancelled.map((e): GameEvent => ({ type: 'Cancelled', id: e.id }));
  }

  function buy(id: ShopItemId): GameEvent[] {
    if (!SHOP.some((i) => i.id === id)) return [];
    const r = buyItem(s.inventory, s.balance, id, s.phase !== 'START');
    if (!r.ok) return [{ type: 'BuyDenied', id, price: r.price }];
    s.inventory = r.inventory;
    s.balance = r.balance;
    return [{ type: 'Bought', id, price: r.price }];
  }

  function pick(index: number): GameEvent[] {
    if (s.phase !== 'PLAYING') return [];
    if (!Number.isInteger(index) || index < 0 || index >= s.board.length) return [];
    const slot = s.board[index]!;
    if (slot.occupant) {
      const penaltyMs = occupiedPenaltyMs(s.board, index, s.levelTimeMs);
      const ev: GameEvent[] = [{ type: 'PickedOccupied', index, penaltyMs, occupant: slot.occupant.kind }];
      s.timeLeftMs -= penaltyMs;
      // While frozen no dynamic event moves; the next unfrozen tick catches up.
      ev.push(...(s.timeLeftMs <= 0 ? timeOut() : s.frozenMs > 0 ? [] : advanceEvents()));
      return ev;
    }
    const w = weights();
    const { kind, delta, best } = evaluatePick(s.board, index, w);
    s.balance = Math.max(0, s.balance + delta);
    const ev: GameEvent[] =
      kind === 'best'
        ? [{ type: 'PickedBest', index, best }]
        : [{ type: 'PickedWorse', index, best, lost: -delta, reason: pickReason(s.board, index, w) }];
    s.playerLevel += 1;
    s.pending = [];
    s.phase = 'LEVEL_RESULT';
    if (s.playerLevel > s.record) {
      s.record = s.playerLevel;
      records[s.difficulty] = s.playerLevel;
      ev.push({ type: 'NewRecord', difficulty: s.difficulty, level: s.playerLevel });
    }
    s.solvedSinceGift += 1;
    if (s.solvedSinceGift >= GIFT_EVERY) {
      s.solvedSinceGift = 0;
      s.giftsWon += 1;
      ev.push({ type: 'GiftWon', total: s.giftsWon });
    }
    ev.push(...endFreeze());
    return ev;
  }

  function tick(dtMs: number): GameEvent[] {
    if (s.phase !== 'PLAYING') return [];
    if (!Number.isFinite(dtMs) || dtMs < 0) return [];
    const out: GameEvent[] = [];
    let thawed = false;
    if (s.frozenMs > 0) {
      // The game clock accumulates only unfrozen time.
      const frozen = Math.min(s.frozenMs, dtMs);
      s.frozenMs -= frozen;
      dtMs -= frozen;
      if (s.frozenMs > 0) return [];
      out.push({ type: 'FreezeEnded' });
      thawed = true;
    }
    tickRemainder += dtMs;
    const steps = Math.floor(tickRemainder / TIMER_STEP_MS);
    if (steps === 0) return thawed ? [...out, ...advanceEvents()] : out;
    tickRemainder -= steps * TIMER_STEP_MS;
    s.timeLeftMs -= steps * TIMER_STEP_MS;
    out.push(...(s.timeLeftMs <= 0 ? timeOut() : advanceEvents()));
    return out;
  }

  /**
   * Telegraphs and applies pending events whose time has come (elapsed since
   * the door opened). Called after every time change while PLAYING.
   */
  function advanceEvents(): GameEvent[] {
    const elapsed = s.levelTimeMs - s.timeLeftMs;
    const out: GameEvent[] = [];
    for (const ev of [...s.pending]) {
      if (!ev.telegraphed && elapsed >= ev.telegraphAtMs) {
        ev.telegraphed = true;
        out.push({ type: 'Telegraphed', id: ev.id, kind: ev.kind, index: ev.index });
        // A time jump (occupied-tap penalty, long tick) past applyAtMs must not
        // skip the warning: the change is re-timed a full TELEGRAPH_MS later.
        if (elapsed >= ev.applyAtMs) {
          ev.applyAtMs = elapsed + TELEGRAPH_MS;
          continue;
        }
      }
      if (elapsed < ev.applyAtMs) continue;
      s.pending = s.pending.filter((p) => p !== ev);
      // Internal level (run level + mode offset), consistent with levelParams.
      const next = applyEvent(s.board, ev, rng, s.difficultyLevel + MODES[s.difficulty].levelOffset);
      if (next) {
        s.board = next;
        refreshHint();
        out.push({ type: 'Applied', id: ev.id, kind: ev.kind, index: ev.index, board: copyBoard(next) });
      } else {
        out.push({ type: 'Cancelled', id: ev.id });
      }
    }
    return out;
  }

  /** Commands that still work while paused (usePowerUp answers 'phase' itself). */
  const PAUSE_PASSTHROUGH = new Set<Command['type']>(['resume', 'endRun', 'buy', 'usePowerUp', 'skipLevel']);

  function dispatch(cmd: Command): GameEvent[] {
    if (s.paused && !PAUSE_PASSTHROUGH.has(cmd.type)) return [];
    switch (cmd.type) {
      case 'startGame': {
        if (s.phase !== 'START') return [];
        s.difficulty = cmd.difficulty;
        s.record = records[cmd.difficulty];
        s.playerLevel = 0;
        s.solvedSinceGift = 0;
        s.giftsWon = 0;
        s.paused = false;
        s.endedByPlayer = false;
        return [newBoard(startDifficultyLevel(cmd.difficulty))];
      }
      case 'openDoor': {
        if (s.phase !== 'DOOR_CLOSED') return [];
        s.phase = 'PLAYING';
        s.timeLeftMs = s.levelTimeMs;
        tickRemainder = 0;
        s.pending = planEvents(s.board, levelParams(s.difficultyLevel, s.difficulty), s.levelTimeMs, rng, nextEventId);
        // A telegraph at elapsed 0 (short levels) goes out with the door, keeping the full TELEGRAPH_MS warning.
        return [{ type: 'DoorOpening' }, ...advanceEvents()];
      }
      case 'pickUrinal':
        return pick(cmd.index);
      case 'tick':
        return tick(cmd.dtMs);
      case 'skipLevel':
        return usePowerUp('skip');
      case 'usePowerUp':
        return usePowerUp(cmd.id);
      case 'buy':
        return buy(cmd.id);
      case 'nextLevel':
        if (s.phase !== 'LEVEL_RESULT') return [];
        return [newBoard(s.difficultyLevel + 1)];
      case 'acknowledgeSummary':
        if (s.phase !== 'SUMMARY') return [];
        s.phase = 'START';
        s.endedByPlayer = false;
        return [];
      case 'pause':
        if (s.phase !== 'PLAYING' && s.phase !== 'DOOR_CLOSED') return [];
        s.paused = true;
        return [{ type: 'Paused' }];
      case 'resume':
        if (!s.paused) return [];
        s.paused = false;
        return [{ type: 'Resumed' }];
      case 'endRun':
        if (s.phase === 'START' || s.phase === 'SUMMARY') return [];
        s.paused = false;
        s.endedByPlayer = true;
        tickRemainder = 0;
        s.pending = [];
        s.phase = 'SUMMARY';
        return [{ type: 'RunEnded' }, ...endFreeze()];
      default:
        return [];
    }
  }

  return {
    get state(): Readonly<GameState> {
      return {
        ...s,
        board: copyBoard(s.board),
        inventory: { ...s.inventory },
        usedThisBoard: [...s.usedThisBoard],
        hint: s.hint && [...s.hint],
        pending: s.pending.map((e) => ({ ...e })),
      };
    },
    dispatch,
  };
}
