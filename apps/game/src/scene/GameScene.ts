import Phaser from 'phaser';
import type { Board, Command, DynamicKind, Game, GameEvent, GameState, PowerUpId, Slot } from '@pisuar/core';
import type { Session } from '../session';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { contains, floorStripH, hitIndex, standRect, urinalRects, type Rect } from './layout';
import { actualLoss, formatTime, hudModel } from './format';
import { TopBar, drawShopIcon } from './TopBar';
import { BAR_DEPTH, BAR_H, LEFT_SLOT, insideBar, shopIconRect } from './topBarLayout';
import type { ShopPort, ShopSceneData } from './ShopScene';
import { audio } from '../audioEngine';
import { heartState } from '../heart';
import { cueForEvent, cueForPowerUp } from '../soundCatalog';
import { backAction } from '../backAction';
import { onAppHidden, onBackButton } from '../lifecycle';
import {
  containImage,
  drawDoor,
  drawForbidden,
  drawSlot,
  hasTexture,
  makeText,
  occupantLabel,
  outlinedRect,
  PALETTE,
  stretchImage,
} from './placeholders';
import { shadowFor } from './eventView';
import { PauseOverlay } from './PauseOverlay';
import { SummaryOverlay } from './SummaryOverlay';
import { IMAGE_SIZES } from '../assets';
import { perfEnabled } from '../perfStats';
import { PerfOverlay } from './PerfOverlay';
import { SlotPool } from './markerPool';
import { ReactionFx } from './ReactionFx';
import { GoodBanner } from './GoodBanner';
import { BoardFx } from './BoardFx';
import { RigLayer, rigTexturesReady } from './RigLayer';
import { rigKindOf } from './rigData';
import { t } from '../i18n';
import { cameraShake, motionTween } from './motion';
import { PowerUpBar } from './PowerUpBar';
import { GiftCounter } from './GiftCounter';
import { HintArrows } from './HintArrows';
import { FREEZE_TIMER_COLOR, FreezeFx } from './FreezeFx';
import { drawItemIcon } from './itemIcons';
import { pantsButtonInfo } from './summaryInfo';
import { canSkipResult, type ResultKind } from './resultSkip';
import { heroReaction, occupiedReaction } from './reactionView';
import type { StartSceneData } from './StartScene';

export interface GameSceneData {
  session: Session;
  /** A fresh run already in DOOR_CLOSED (from `session.newGame`). */
  game: Game;
}

/**
 * Kept ≤ 300 ms on purpose: the core starts the level clock at `openDoor`, so
 * the opening animation eats a little of the player's time. We accept that
 * rather than delaying `openDoor` (which would let taps land on a closed door).
 */
const DOOR_OPEN_MS = 250;
/** How long correct urinals stay highlighted before `nextLevel`. */
const RESULT_SHOW_MS = 1000;
/** Largest frame delta passed to `tick` (a long stall must not eat the timer). */
const MAX_TICK_MS = 100;
/** Extra vertical tap area above/below the urinal row. */
const HIT_PAD_Y = 220;

/** Font size of the pooled telegraph glyphs; scaled per urinal width. */
const GLYPH_PX = 100;

const FLOOR_H = IMAGE_SIZES.bg_floor!.h;
/** Pause button in the top-left corner of the HUD. */
const PAUSE_RECT: Rect = LEFT_SLOT;
/** Shop button next to the pause button. */
const SHOP_RECT: Rect = shopIconRect('game');
/** Ignore taps this long after coming back from the shop. */
const SHOP_RETURN_LOCK_MS = 300;
/** Power-up icon flash and mop wipe: above the board, below the bar (80) and the overlays. */
const PU_FX_DEPTH = 60;
const PU_FLASH_MS = 500;
const MOP_WIPE_MS = 450;
/** Centred door, same 700:1100 proportion as the `door` art. */
// Starts below the big timer under the top bar.
const DOOR_RECT: Rect = { x: (GAME_WIDTH - 520) / 2, y: 250, w: 520, h: 800 };

/** Compact identity of a hint array for change detection ('' = none). */
function hintKeyOf(hint: readonly number[] | null): string {
  return hint ? hint.join(',') : '';
}

export class GameScene extends Phaser.Scene {
  private run!: Game;
  private session!: Session;
  private rects: Rect[] = [];

  /** Build buffer for the static board; drawn once into `boardTex` and never shown itself. */
  private board!: Phaser.GameObjects.Container;
  /** The baked static board: one image per frame instead of ~50 objects + Graphics. */
  private boardTex: Phaser.GameObjects.RenderTexture | null = null;
  /** Live occupant figures above the baked board, below the markers. */
  private rigLayer!: RigLayer;
  private boardFx!: BoardFx;
  private markerLayer!: Phaser.GameObjects.Container;
  /** Telegraph markers by scheduled-event id; hidden together with the board. */
  private markers = new Map<number, Phaser.GameObjects.Container>();
  /** Preallocated telegraph glyphs per event kind (2 each: two events can overlap from level 30). */
  private glyphPools = new Map<DynamicKind, SlotPool<Phaser.GameObjects.Text>>();
  /** The pooled glyph a live marker holds, returned to its pool on removal. */
  private markerGlyphs = new Map<number, { kind: DynamicKind; text: Phaser.GameObjects.Text }>();
  /** Short-lived "applied" flash objects, so a rebuild/clear can drop them. */
  private flashFx = new Set<Phaser.GameObjects.GameObject>();
  private highlights!: Phaser.GameObjects.Graphics;
  private door!: Phaser.GameObjects.Container;
  private bar!: PowerUpBar;
  private giftCounter!: GiftCounter;
  private hintArrows!: HintArrows;
  private freezeFx!: FreezeFx;
  /** Big power-up icon flashed over the board (plugs / mop / cleaner); redrawn per use. */
  private puFlash!: Phaser.GameObjects.Graphics;
  private mopWipe!: Phaser.GameObjects.Rectangle;
  /** Small plugs icon beside the result message (pick scored with plugs). */
  private msgPlugs!: Phaser.GameObjects.Graphics;
  /** Best urinals of the last pick (hint arrows turn green / red), null while playing. */
  private hintBest: number[] | null = null;
  /** `hint` as last drawn (see `hintKeyOf`). */
  private hintKey = '';
  /** The next Resumed plays no pop (the shop already played one on closing). */
  private silentResume = false;
  private topBar!: TopBar;
  private recordAtStart = 0;
  private timerText!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private summary!: SummaryOverlay;
  private pause!: PauseOverlay;
  private pauseBg!: Phaser.GameObjects.Graphics;
  private pauseText!: Phaser.GameObjects.Text;
  private shopIcon!: Phaser.GameObjects.Image;
  /** The shop scene runs on top; this scene is paused (Phaser) under it. */
  private shopOpen = false;

  /** Ignore taps until this game-loop time (door animation, just back from the shop); see `loopNow`. */
  private inputLockedUntil = 0;
  private reactionFx!: ReactionFx;
  private goodBanner!: GoodBanner;
  /** The pending auto-advance after a pick; a tap may cancel it (see `canSkipResult`). */
  private resultTimer: Phaser.Time.TimerEvent | null = null;
  private resultKind: ResultKind | null = null;
  private resultAt = 0;
  /** Debug frame-time overlay; null unless the `perf` build mode / `?perf` is on. */
  private perf: PerfOverlay | null = null;

  constructor() {
    super('GameScene');
  }

  /** Phaser reuses the scene instance across starts: reset per-run fields here. */
  init(data: GameSceneData): void {
    this.session = data.session;
    this.run = data.game;
    // The HUD shows the record as it stood when the run began.
    this.recordAtStart = data.game.state.record;
    this.rects = [];
    this.boardTex = null;
    this.rigLayer = undefined as unknown as RigLayer;
    this.boardFx = undefined as unknown as BoardFx;
    this.resultTimer = null;
    this.resultKind = null;
    this.markers = new Map();
    this.glyphPools = new Map();
    this.markerGlyphs = new Map();
    this.flashFx = new Set();
    this.inputLockedUntil = 0;
    this.perf = null;
    this.shopOpen = false;
    this.hintBest = null;
    this.hintKey = '';
    this.silentResume = false;
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, PALETTE.background);
    if (hasTexture(this, 'bg_wall')) stretchImage(this, 'bg_wall', { x: 0, y: 0, w: width, h: height });
    else this.add.rectangle(width / 2, height * 0.5, width, height * 0.7, PALETTE.wall);
    if (hasTexture(this, 'bg_floor')) stretchImage(this, 'bg_floor', { x: 0, y: height - FLOOR_H, w: width, h: FLOOR_H });

    this.board = this.add.container(0, 0).setVisible(false);
    this.boardTex = this.add.renderTexture(0, 0, width, height).setOrigin(0, 0);
    this.rigLayer = new RigLayer(this);
    this.boardFx = new BoardFx(this);
    this.freezeFx = new FreezeFx(this, { x: 0, y: BAR_H, w: width, h: height - BAR_H });
    this.markerLayer = this.add.container(0, 0);
    this.reactionFx = new ReactionFx(this, undefined, (rig) => this.rigLayer.isLive(rig));
    this.goodBanner = new GoodBanner(this);
    for (const kind of ['mop', 'arrive', 'leave'] as const) {
      const { glyph, tint } = shadowFor(kind);
      const texts = [0, 1].map(() =>
        makeText(this, 0, 0, GLYPH_PX, glyph).setColor(`#${tint.toString(16).padStart(6, '0')}`).setVisible(false),
      );
      for (const t of texts) this.markerLayer.add(t);
      this.glyphPools.set(kind, new SlotPool(texts));
    }
    this.highlights = this.add.graphics();
    this.hintArrows = new HintArrows(this);
    this.door = this.add.container(DOOR_RECT.x, DOOR_RECT.y);
    if (hasTexture(this, 'door')) {
      this.door.add(stretchImage(this, 'door', { x: 0, y: 0, w: DOOR_RECT.w, h: DOOR_RECT.h }));
      if (hasTexture(this, 'hand')) {
        this.door.add(
          this.add.image(DOOR_RECT.w * 0.8, DOOR_RECT.h * 0.5, 'hand').setDisplaySize(200, 200),
        );
      }
    } else {
      const doorG = this.add.graphics();
      drawDoor(doorG, DOOR_RECT.w, DOOR_RECT.h);
      this.door.add(doorG);
    }

    this.topBar = new TopBar(this);
    this.timerText = makeText(this, width / 2, BAR_H + 70, 100);
    // Between the floor strip and the power-up bar.
    this.message = makeText(this, width / 2, height - 190, 84).setAlpha(0);
    this.msgPlugs = this.add.graphics().setAlpha(0);
    drawItemIcon(this.msgPlugs, 'plugs', 0, 0, 70);
    this.puFlash = this.add.graphics().setDepth(PU_FX_DEPTH).setVisible(false);
    this.mopWipe = this.add.rectangle(0, 0, 220, 10, 0xffffff, 0.7).setDepth(PU_FX_DEPTH).setVisible(false);
    this.bar = new PowerUpBar(this);
    this.giftCounter = new GiftCounter(this);

    this.pauseBg = this.add.graphics().setDepth(BAR_DEPTH);
    outlinedRect(this.pauseBg, PAUSE_RECT, PALETTE.button);
    this.pauseText = makeText(this, PAUSE_RECT.x + PAUSE_RECT.w / 2, PAUSE_RECT.y + PAUSE_RECT.h / 2, 56, 'II').setDepth(BAR_DEPTH);
    this.shopIcon = drawShopIcon(this, SHOP_RECT, PALETTE.button, PALETTE.outline);
    this.pause = new PauseOverlay(this, {
      onResume: () => {
        audio.playCue('btnGreen');
        this.dispatch({ type: 'resume' });
      },
      onEndRun: () => {
        audio.playCue('btnRed');
        this.dispatch({ type: 'endRun' });
      },
    });

    this.summary = new SummaryOverlay(this, {
      onContinue: () => {
        audio.playCue('btnYellow');
        // Owned pants are used; otherwise one is bought at the in-run price first.
        if (pantsButtonInfo(this.run.state).buyFirst) this.dispatch({ type: 'buy', id: 'pants' });
        if (this.run.state.inventory.pants > 0) this.dispatch({ type: 'usePowerUp', id: 'pants' });
      },
      onOk: () => {
        audio.playCue('btnGreen');
        this.dispatch({ type: 'acknowledgeSummary' });
        this.toStart();
      },
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p.x, p.y));
    // Backgrounding the app discards the run (spec 5.4: "wyjście z poziomu =
    // świeża gra", no pause): page hidden in the browser, or Capacitor's
    // appStateChange on Android. Balance and records live in the session,
    // which already persisted them as the events happened.
    const offHidden = onAppHidden(() => this.toStart());
    const offBack = onBackButton(() => this.onBack());
    if (perfEnabled(import.meta.env.MODE, window.location.search)) this.perf = new PerfOverlay(this);
    audio.setTheme('game');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      // Leaving the run (e.g. app backgrounded) while the shop is open closes the shop too.
      if (this.shopOpen) this.scene.stop('ShopScene');
      this.shopOpen = false;
      audio.setHeart('none');
      audio.setPaused(false);
      this.freezeFx.reset();
      audio.restoreMusic();
      offHidden();
      offBack();
      this.perf?.destroy();
      this.perf = null;
      this.reactionFx.dispose();
      this.goodBanner.hide();
    });

    this.syncFromState();
  }

  update(_time: number, delta: number): void {
    this.perf?.frame(delta);
    // `tick` is a no-op outside PLAYING; the state is read once per frame.
    const events = this.run.dispatch({ type: 'tick', dtMs: Math.min(delta, MAX_TICK_MS) });
    const s = this.run.state;
    audio.setHeart(heartState(s.timeLeftMs, s.phase, s.paused));
    if (events.length > 0) this.afterEvents(s, events);
    else if (s.phase === 'PLAYING') this.refreshHud(s);
  }

  // ---- input -------------------------------------------------------------

  private onTap(x: number, y: number): void {
    if (this.summary.tap(x, y)) return;
    // Checked before the pause overlay: the shop can also be opened from the pause screen.
    // Same input lock as the pause button (door opening, just back from the shop).
    if (this.canShop(this.run.state) && contains(SHOP_RECT, x, y) && this.loopNow() >= this.inputLockedUntil) {
      this.openShop();
      return;
    }
    if (this.pause.tap(x, y)) return;
    if (this.loopNow() < this.inputLockedUntil) return;
    const s = this.run.state;
    // A tap may skip the wait after a pick (never right away after a wrong one: the reaction explains it).
    if (
      s.phase === 'LEVEL_RESULT' &&
      this.resultTimer &&
      this.resultKind &&
      canSkipResult(this.resultKind, this.time.now - this.resultAt)
    ) {
      this.resultTimer.remove(false);
      this.advanceResult();
      return;
    }
    if (this.canPause(s) && contains(PAUSE_RECT, x, y)) {
      this.dispatch({ type: 'pause' });
      return;
    }
    // The rest of the top bar is not a play area.
    if (insideBar(y)) return;
    // Bar taps go to the core while the board is played: its answer (used / none) picks the sound.
    // In LEVEL_RESULT they are ignored (the result-skip tap above already had its turn); the core
    // would answer 'phase' there, which does not match the icon the player sees.
    const pu = this.bar.hit(x, y);
    if (pu) {
      if (s.phase === 'PLAYING') this.dispatch({ type: 'usePowerUp', id: pu });
      return;
    }
    if (s.phase === 'DOOR_CLOSED') {
      this.dispatch({ type: 'openDoor' });
      return;
    }
    if (s.phase === 'PLAYING') {
      const i = hitIndex(this.rects, x, y, HIT_PAD_Y);
      if (i >= 0) this.dispatch({ type: 'pickUrinal', index: i });
    }
  }

  private canPause(s: Readonly<GameState>): boolean {
    return !s.paused && (s.phase === 'PLAYING' || s.phase === 'DOOR_CLOSED');
  }

  /** The shop is available while a board is up (door closed or playing), paused or not. */
  private canShop(s: Readonly<GameState>): boolean {
    return !this.shopOpen && (s.phase === 'PLAYING' || s.phase === 'DOOR_CLOSED');
  }

  /**
   * Opens the shop over the run. The run is paused like with the pause button;
   * closing the shop resumes it, unless it was already paused before (then the
   * pause screen is still there). Purchases go through the running game so
   * its saves (Bought events) keep them.
   */
  private openShop(): void {
    const wasPaused = this.run.state.paused;
    // Pausing plays its own pop.
    if (wasPaused) audio.playCue('pop');
    else this.dispatch({ type: 'pause' });
    this.shopOpen = true;
    const port: ShopPort = {
      balance: () => this.run.state.balance,
      inventory: () => ({ ...this.run.state.inventory }),
      buy: (id) => {
        const events = this.run.dispatch({ type: 'buy', id });
        const s = this.run.state;
        // Persist only: the shop plays its own sounds and feedback.
        if (events.length > 0) void this.session.onEvents(s.difficulty, s, events);
        this.refreshHud(s);
        const ev = events.find((e) => e.type === 'Bought' || e.type === 'BuyDenied');
        const price = ev && 'price' in ev ? ev.price : 0;
        return ev?.type === 'Bought' ? { ok: true, price } : { ok: false, price };
      },
    };
    const data: ShopSceneData = {
      inRun: true,
      port,
      onClose: () => {
        this.shopOpen = false;
        this.scene.resume();
        // The scene clock was frozen while the shop was open: lock on the game loop clock.
        this.inputLockedUntil = this.loopNow() + SHOP_RETURN_LOCK_MS;
        // The shop played the closing pop; the resume must not play a second one.
        if (!wasPaused && this.run.state.paused) {
          this.silentResume = true;
          this.dispatch({ type: 'resume' });
          this.silentResume = false;
        } else this.refreshHud(this.run.state);
      },
    };
    this.scene.launch('ShopScene', data);
    this.scene.bringToTop('ShopScene');
    this.scene.pause();
  }

  /** System "Wstecz": pause / resume / summary OK (exit lives on the start screen). */
  private onBack(): void {
    // The shop scene handles back while it is open.
    if (this.shopOpen) return;
    const s = this.run.state;
    const screen = s.phase === 'SUMMARY' ? 'summary' : 'play';
    // Same gate as the HUD pause button: no pause during the level result / door opening.
    if (screen === 'play' && !s.paused && !this.canPause(s)) return;
    switch (backAction(screen, s.paused)) {
      case 'pause':
        this.dispatch({ type: 'pause' });
        break;
      case 'resume':
        this.dispatch({ type: 'resume' });
        break;
      case 'summaryOk':
        if (this.summary.visible && this.time.now >= this.summary.lockedUntil) {
          this.dispatch({ type: 'acknowledgeSummary' });
          this.toStart();
        }
        break;
      default:
        break;
    }
  }

  /** Balance before the command being dispatched (for the real loss shown). */
  private balanceBefore = 0;

  private dispatch(cmd: Command): void {
    this.balanceBefore = this.run.state.balance;
    const events = this.run.dispatch(cmd);
    this.afterEvents(this.run.state, events);
  }

  /** Persist (async, never throws), update the view, refresh the HUD. */
  private afterEvents(s: Readonly<GameState>, events: GameEvent[]): void {
    if (events.length > 0) void this.session.onEvents(s.difficulty, s, events);
    this.handle(s, events);
    // The core recomputes an active hint after plugs / mop / dynamic events: redraw when it changed.
    if (hintKeyOf(s.hint) !== this.hintKey) this.syncHint(s);
    this.refreshHud(s);
  }

  // ---- events → view -----------------------------------------------------

  private handle(s: Readonly<GameState>, events: GameEvent[]): void {
    for (const ev of events) {
      const cue = cueForEvent(ev.type);
      if (cue) audio.playCue(cue);
      switch (ev.type) {
        case 'LevelStarted':
          audio.setTheme('game');
          this.syncFromState(s);
          break;
        case 'DoorOpening':
          this.openDoorAnim();
          break;
        case 'PickedBest':
          this.clearMarkers();
          this.hintBest = ev.best;
          this.syncHint(s);
          this.showGoodBanner(ev.index, s.plugs);
          this.reactFx(heroReaction('best', null), ev.index);
          this.showResult(ev.best, 'best');
          break;
        case 'PickedWorse':
          this.clearMarkers();
          this.hintBest = ev.best;
          this.syncHint(s);
          {
            const lost = actualLoss(this.balanceBefore, s.balance);
            this.say(lost > 0 ? t('game.badLoss', { n: lost }) : t('game.bad'), PALETTE.textBad, s.plugs);
          }
          this.reactFx(heroReaction('worse', ev.reason), ev.index);
          this.showResult(ev.best, 'worse');
          break;
        case 'PickedOccupied':
          cameraShake(this, 200, 0.012);
          this.floatText(this.rects[ev.index], `−${formatTime(ev.penaltyMs)} s`);
          if (this.rects[ev.index]) {
            this.reactionFx.playOccupied(
              occupiedReaction(ev.occupant),
              this.rects[ev.index]!,
              this.rigLayer.rigAt(ev.index),
            );
          }
          this.flashTimer();
          break;
        case 'TimedOut':
          audio.setTheme('peed');
          audio.setHeart('none');
          this.message.setAlpha(0);
          this.clearMarkers();
          this.hintArrows.clear();
          this.showOverlay(this.summary, s);
          break;
        case 'Telegraphed':
          this.addMarker(ev.id, ev.kind, ev.index);
          break;
        case 'Applied':
          this.removeMarker(ev.id);
          this.buildBoard(ev.board);
          this.flashApplied(ev.kind, ev.index);
          // A late arrival may stand on a hinted urinal: no arrow over him.
          this.syncHint(s);
          break;
        case 'Cancelled':
          this.removeMarker(ev.id);
          break;
        case 'Paused':
          audio.setPaused(true);
          audio.playCue('pop');
          this.setBoardVisible(false);
          this.showOverlay(this.pause, s);
          break;
        case 'Resumed':
          audio.setPaused(false);
          if (!this.silentResume) audio.playCue('pop');
          this.pause.hide();
          this.setBoardVisible(s.phase !== 'DOOR_CLOSED');
          break;
        case 'RunEnded':
          audio.setTheme('menu');
          audio.setHeart('none');
          this.pause.hide();
          this.message.setAlpha(0);
          this.clearMarkers();
          this.hintArrows.clear();
          this.showOverlay(this.summary, s);
          break;
        case 'PowerUpUsed':
          audio.playCue(cueForPowerUp(ev.id));
          this.bar.pop(ev.id);
          this.applyPowerUp(ev.id, s);
          break;
        case 'PowerUpUnavailable':
          // 'phase' (e.g. pants while playing) shares the "none" sound.
          audio.playCue(ev.reason === 'used' ? 'puUsed' : 'puNone');
          break;
        case 'FreezeEnded':
          this.freezeFx.stop();
          this.timerText.setColor(this.timerColor());
          // Only a freeze running out is announced; a pick / skip / timeout has its own sound.
          if (s.phase === 'PLAYING') audio.playCue('puFreezeEnd');
          break;
        case 'GiftWon':
          this.giftCounter.won();
          break;
        case 'Bought':
          this.say(`−${ev.price}`, PALETTE.textDim);
          break;
        case 'NewRecord':
          // Shown in the summary ("Rekord: N"); a mid-run banner can come later.
          break;
        default:
          // BuyDenied (summary pants button is greyed out when unaffordable), Continued (LevelStarted follows).
          break;
      }
    }
  }

  /** Full rebuild of the view from a state snapshot (new level / new run). */
  private syncFromState(s: Readonly<GameState> = this.run.state): void {
    const closed = s.phase === 'DOOR_CLOSED';
    this.tweens.killTweensOf([this.door, this.timerText]);
    this.reactionFx.clear();
    this.goodBanner.hide();
    this.resultTimer?.remove(false);
    this.resultTimer = null;
    this.inputLockedUntil = 0;
    this.hintBest = null;
    if (s.frozenMs > 0) this.freezeFx.start();
    else this.freezeFx.reset();
    this.buildBoard(s.board);
    this.highlights.clear();
    // The board stays hidden behind the closed door: the clock is stopped
    // then, so peeking would let the player think for free.
    this.setBoardVisible(!closed && !s.paused);
    this.clearMarkers();
    for (const ev of s.pending) if (ev.telegraphed) this.addMarker(ev.id, ev.kind, ev.index);
    this.door.setScale(1, 1).setVisible(closed);
    if (s.phase === 'SUMMARY') this.showOverlay(this.summary, s);
    else this.summary.hide();
    if (s.paused) this.showOverlay(this.pause, s);
    else this.pause.hide();
    this.syncHint(s);
    this.timerText.setColor(this.timerColor()).setScale(1);
    this.refreshHud(s);
  }

  private buildBoard(board: Board): void {
    const { width, height } = this.scale;
    this.board.removeAll(true);
    this.rects = urinalRects(board.length, width, height);
    const g = this.add.graphics();
    this.board.add(g);
    const textured = new Set<number>();
    board.forEach((slot, i) => {
      if (this.drawSlotView(g, this.rects[i]!, slot)) textured.add(i);
    });
    // Bake: Phaser re-runs every Graphics command each frame, so the static board is
    // drawn once into a texture and the build objects are dropped.
    const tex = this.boardTex;
    if (!tex) return;
    this.rigLayer.sync(board, this.rects, (i) => textured.has(i));
    this.boardFx.setBoard(board, this.rects, { plugs: this.run.state.plugs });
    this.board.setVisible(true);
    tex.clear();
    tex.draw(this.board);
    this.board.setVisible(false);
    this.board.removeAll(true);
  }

  /** One slot from textures where they exist, else the placeholder shapes. */
  /** Returns true when the textured art path was taken (so the live rig may be shown). */
  private drawSlotView(g: Phaser.GameObjects.Graphics, r: Rect, slot: Slot): boolean {
    const floorKey = slot.floor !== 'clean' ? `floor_${slot.floor}` : '';
    const kind = slot.occupant?.kind;
    const rigKind = kind ? rigKindOf(kind) : null;
    const oos = kind === 'outOfOrder';
    const baseKey = oos ? 'urinal_oos' : 'urinal';
    const art =
      hasTexture(this, baseKey) &&
      (floorKey === '' || hasTexture(this, floorKey)) &&
      (rigKind === null || rigTexturesReady(this, rigKind));
    if (!art) {
      drawSlot(g, r, slot);
      // `gap` already has its forbidden glyph drawn by `drawSlot` ('⊘' may be tofu).
      if (kind && kind !== 'gap') {
        const marker = makeText(this, r.x + r.w / 2, r.y + r.h * 0.35, Math.max(28, r.w * 0.6));
        marker.setText(occupantLabel(kind));
        this.board.add(marker);
      }
      return false;
    }
    const floorH = floorStripH(r);
    const strip = { x: r.x - 4, y: r.y + r.h, w: r.w + 8, h: floorH };
    if (floorKey) this.board.add(stretchImage(this, floorKey, strip));
    else outlinedRect(g, strip, PALETTE.floor.clean, 6);
    this.board.add(containImage(this, baseKey, { x: r.x, y: r.y + r.h * 0.35, w: r.w, h: r.h * 0.65 }));
    if (kind === 'gap') {
      // A free-looking urinal with a trap-coloured 'forbidden' glyph (no SVG).
      const glyph = this.add.graphics();
      this.board.add(glyph);
      drawForbidden(glyph, r.x + r.w / 2, r.y + r.h * 0.6, r.w * 0.3);
    }
    // Occupants are live rigs (RigLayer), not part of the bake.
    return true;
  }

  /**
   * Opens the pause or summary screen. The hero and his reaction (wave, brawl, banner) sit above
   * the overlays, so they are cleared first: a time loss that ends the run must not leave them on top.
   */
  private showOverlay(overlay: { show(s: Readonly<GameState>): void }, s: Readonly<GameState>): void {
    this.reactionFx.clear();
    this.goodBanner.hide();
    overlay.show(s);
  }

  private refreshHud(s: Readonly<GameState>): void {
    // Text.setText is a no-op for an unchanged string; colours/graphics are cached.
    const hud = hudModel(s, this.recordAtStart);
    this.topBar.setCentre(hud.centre);
    this.topBar.setBalance(hud.balance);
    this.timerText.setText(formatTime(s.timeLeftMs));
    // The bar is shown with the board: not behind the closed door, the pause screen or the summary.
    this.bar.setVisible(!s.paused && (s.phase === 'PLAYING' || s.phase === 'LEVEL_RESULT'));
    this.bar.refresh(s);
    this.giftCounter.setVisible(!s.paused && (s.phase === 'PLAYING' || s.phase === 'LEVEL_RESULT'));
    this.giftCounter.refresh(s);
    const showPause = this.canPause(s);
    this.pauseBg.setVisible(showPause);
    this.pauseText.setVisible(showPause);
    this.shopIcon.setVisible(this.canShop(s));
    if (this.summary.visible) this.summary.refresh(s);
  }

  // ---- animations ---------------------------------------------------------

  private openDoorAnim(): void {
    this.inputLockedUntil = this.loopNow() + DOOR_OPEN_MS;
    this.setBoardVisible(true);
    motionTween(this, {
      targets: this.door,
      scaleX: 0,
      duration: DOOR_OPEN_MS,
      ease: 'Quad.easeIn',
      onComplete: () => this.door.setVisible(false),
    });
  }

  private setBoardVisible(v: boolean): void {
    this.boardTex?.setVisible(v);
    this.rigLayer.container.setVisible(v);
    this.boardFx.setVisible(v);
    this.markerLayer.setVisible(v);
    this.hintArrows.setVisible(v);
    this.freezeFx.setVisible(v);
  }

  // ---- power-ups ------------------------------------------------------------

  /** View side of a used power-up (its sound and the bar pop are already played). */
  private applyPowerUp(id: PowerUpId, s: Readonly<GameState>): void {
    switch (id) {
      case 'hint':
        this.syncHint(s);
        break;
      case 'freeze1':
      case 'freeze2':
      case 'freeze3':
        this.freezeFx.start();
        this.timerText.setColor(this.timerColor());
        break;
      case 'plugs':
        // Rebuild for the smell FX (left out with plugs); the board itself is unchanged.
        this.buildBoard(s.board);
        this.flashPowerUp(id);
        break;
      case 'mop':
      case 'cleaner':
        // The core cleaned the wet floors (no Applied event for it): rebake, then wipe.
        this.buildBoard(s.board);
        this.syncHint(s);
        this.wipeFloors();
        this.flashPowerUp(id);
        break;
      default:
        // skip / pants: LevelStarted follows and rebuilds everything.
        break;
    }
  }

  private syncHint(s: Readonly<GameState>): void {
    this.hintKey = hintKeyOf(s.hint);
    this.hintArrows.sync(s.hint, s.board, this.rects, this.hintBest, s.phase);
  }

  /**
   * Game-loop time. Unlike `this.time.now` it keeps running while this scene is
   * paused under the shop, so a lock set right after `scene.resume()` really lasts.
   */
  private loopNow(): number {
    return this.game.loop.time;
  }

  /** Big icon of the power-up over the board, growing and fading out. */
  private flashPowerUp(id: PowerUpId): void {
    const g = this.puFlash;
    this.tweens.killTweensOf(g);
    g.clear();
    drawItemIcon(g, id, 0, 0, 300);
    const r = this.rects[0];
    const y = r ? r.y + r.h / 2 : this.scale.height / 2;
    g.setPosition(this.scale.width / 2, y).setScale(0.8).setAlpha(0.95).setVisible(true);
    motionTween(this, {
      targets: g,
      scale: 1.3,
      alpha: 0,
      duration: PU_FLASH_MS,
      ease: 'Quad.easeOut',
      onComplete: () => g.setVisible(false),
    });
  }

  /** A light band sweeping left to right along the floor strips (mop). */
  private wipeFloors(): void {
    const r = this.rects[0];
    if (!r) return;
    const w = this.mopWipe;
    this.tweens.killTweensOf(w);
    const h = floorStripH(r) * 2;
    w.setSize(220, h).setDisplaySize(220, h);
    w.setPosition(-110, r.y + r.h + floorStripH(r) / 2).setAlpha(0.7).setVisible(true);
    motionTween(this, {
      targets: w,
      x: this.scale.width + 110,
      duration: MOP_WIPE_MS,
      ease: 'Sine.easeInOut',
      onComplete: () => w.setVisible(false),
    });
  }

  /** Timer colour at rest: blue while frozen. */
  private timerColor(): string {
    return this.freezeFx.active ? FREEZE_TIMER_COLOR : PALETTE.text;
  }

  /** Pulsing shadow + glyph over the slot the next change will touch. */
  private addMarker(id: number, kind: DynamicKind, index: number): void {
    const r = this.rects[index];
    if (!r || this.markers.has(id)) return;
    const m = this.add.container(0, 0);
    if (hasTexture(this, 'shadow')) m.add(stretchImage(this, 'shadow', { x: r.x, y: r.y + r.h * 0.35, w: r.w, h: r.h * 0.65 }));
    else {
      const g = this.add.graphics();
      outlinedRect(g, { x: r.x, y: r.y + r.h * 0.35, w: r.w, h: r.h * 0.65 }, PALETTE.outline, r.w * 0.3);
      m.add(g);
    }
    this.markerLayer.add(m);
    // Glyph from the pool (no new Text/canvas texture mid-game); pool exhausted → shadow only.
    const text = this.glyphPools.get(kind)?.acquire();
    if (text) {
      text.setPosition(r.x + r.w / 2, r.y + r.h * 0.12).setScale(Math.max(40, r.w * 1.1) / GLYPH_PX).setVisible(true);
      this.markerLayer.bringToTop(text);
      this.markerGlyphs.set(id, { kind, text });
    }
    this.markers.set(id, m);
    motionTween(this, { targets: text ? [m, text] : [m], alpha: 0.45, duration: 350, yoyo: true, repeat: -1 });
  }

  private removeMarker(id: number): void {
    const m = this.markers.get(id);
    if (!m) return;
    const g = this.markerGlyphs.get(id);
    this.tweens.killTweensOf(g ? [m, g.text] : [m]);
    m.destroy();
    this.markers.delete(id);
    if (g) {
      g.text.setVisible(false).setAlpha(1);
      this.glyphPools.get(g.kind)?.release(g.text);
      this.markerGlyphs.delete(id);
    }
  }

  private clearMarkers(): void {
    for (const id of [...this.markers.keys()]) this.removeMarker(id);
    for (const fx of [...this.flashFx]) {
      this.tweens.killTweensOf(fx);
      fx.destroy();
    }
    this.flashFx.clear();
  }

  /** Short flash on the changed slot (the cleaner for a mop, a white flash otherwise). */
  private flashApplied(kind: DynamicKind, index: number): void {
    const r = this.rects[index];
    if (!r) return;
    const key = kind === 'mop' ? 'cleaner' : kind === 'arrive' ? 'person_late' : '';
    const fx: Phaser.GameObjects.GameObject =
      key && hasTexture(this, key)
        ? containImage(this, key, { x: r.x + r.w * 0.1, y: r.y, w: r.w * 0.8, h: r.h * 0.75 })
        : this.add.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, 0xffffff, 0.7);
    this.flashFx.add(fx);
    motionTween(this, {
      targets: fx,
      alpha: 0,
      duration: 450,
      onComplete: () => {
        this.flashFx.delete(fx);
        fx.destroy();
      },
    });
  }

  /** Highlight the best urinals for a moment, then go to the next level. */
  private reactFx(reaction: ReturnType<typeof heroReaction>, index: number): void {
    const r = this.rects[index];
    if (r) this.reactionFx.playHero(reaction, r);
  }

  private showGoodBanner(index: number, plugs: boolean): void {
    const r = this.rects[index];
    if (!r) return;
    const head = standRect(r);
    this.goodBanner.show({ x: head.x + head.w / 2, y: head.y }, plugs);
  }

  private advanceResult(): void {
    this.resultTimer = null;
    this.dispatch({ type: 'nextLevel' });
  }

  private showResult(best: number[], kind: ResultKind): void {
    this.resultKind = kind;
    this.resultAt = this.time.now;
    this.highlights.clear();
    this.highlights.lineStyle(14, PALETTE.best, 1);
    for (const i of best) {
      const r = this.rects[i];
      if (r) this.highlights.strokeRoundedRect(r.x - 12, r.y - 12, r.w + 24, r.h + 24, 16);
    }
    this.resultTimer = this.time.delayedCall(RESULT_SHOW_MS, () => this.advanceResult());
  }

  /** `plugs`: a small plugs icon left of the text (the pick was scored with nose plugs). */
  private say(msg: string, color: string, plugs = false): void {
    this.tweens.killTweensOf([this.message, this.msgPlugs]);
    this.message.setText(msg).setColor(color).setAlpha(1);
    this.msgPlugs.setPosition(this.message.x - this.message.width / 2 - 56, this.message.y).setAlpha(plugs ? 1 : 0);
    const targets = plugs ? [this.message, this.msgPlugs] : [this.message];
    motionTween(this, { targets, alpha: 0, delay: 700, duration: 400, keepUntilEnd: true });
  }

  private floatText(r: Rect | undefined, msg: string): void {
    const x = r ? r.x + r.w / 2 : this.scale.width / 2;
    const y = r ? r.y - 40 : this.scale.height / 2;
    const t = makeText(this, x, y, 64, msg).setColor(PALETTE.textBad);
    motionTween(this, {
      targets: t,
      y: y - 140,
      alpha: 0,
      duration: 900,
      keepUntilEnd: true,
      onComplete: () => t.destroy(),
    });
  }

  private flashTimer(): void {
    this.timerText.setColor(PALETTE.textBad);
    motionTween(this, { targets: this.timerText, scale: 1.25, duration: 120, yoyo: true });
    this.time.delayedCall(400, () => this.timerText.setColor(this.timerColor()));
  }

  // ---- misc -----------------------------------------------------------------

  /** Leave the run for the start screen (fresh game next time). */
  private toStart(): void {
    const data: StartSceneData = { session: this.session };
    this.scene.start('StartScene', data);
  }
}
