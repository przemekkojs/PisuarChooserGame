import type Phaser from 'phaser';
import { getSettings } from '../settings';

/**
 * The only way scenes start animations. With "Disable animations" the motion
 * is dropped but the information stays: end values are applied at once, loops
 * and yoyos stay in their start pose. `keepUntilEnd: true` keeps the start state for
 * delay + duration first (for things the player must still read, e.g. the
 * "-N s" penalty text), then applies the end state.
 */
export type MotionConfig = Phaser.Types.Tweens.TweenBuilderConfig & { keepUntilEnd?: boolean };

const NON_PROPS = new Set([
  'targets', 'duration', 'delay', 'repeat', 'repeatDelay', 'yoyo', 'keepUntilEnd', 'ease', 'loop',
  'onComplete', 'onStart', 'onUpdate', 'onYoyo', 'onRepeat', 'completeDelay', 'paused',
]);

function applyEnd(config: MotionConfig): void {
  const rawTargets = (config as { targets?: unknown }).targets;
  const targets = Array.isArray(rawTargets) ? rawTargets : [rawTargets];
  for (const target of targets) {
    if (typeof target !== 'object' || target === null) continue;
    for (const [key, value] of Object.entries(config)) {
      if (NON_PROPS.has(key) || typeof value !== 'number') continue;
      (target as Record<string, unknown>)[key] = value;
    }
  }
  (config.onComplete as ((...a: unknown[]) => void) | undefined)?.(null, targets);
}

export function motionTween(scene: Phaser.Scene, config: MotionConfig): Phaser.Tweens.Tween | null {
  if (!getSettings().animationsDisabled) return scene.tweens.add(config) as Phaser.Tweens.Tween;
  const looping = config.yoyo === true || config.repeat === -1;
  if (looping) return null;
  if (config.keepUntilEnd) {
    const delay = typeof config.delay === 'number' ? config.delay : 0;
    const duration = typeof config.duration === 'number' ? config.duration : 0;
    scene.time.delayedCall(delay + duration, () => applyEnd(config));
    return null;
  }
  applyEnd(config);
  return null;
}

export function cameraFlash(scene: Phaser.Scene, ...args: Parameters<Phaser.Cameras.Scene2D.Camera['flash']>): void {
  if (getSettings().animationsDisabled) return;
  scene.cameras.main.flash(...args);
}

export function cameraShake(scene: Phaser.Scene, ...args: Parameters<Phaser.Cameras.Scene2D.Camera['shake']>): void {
  if (getSettings().animationsDisabled) return;
  scene.cameras.main.shake(...args);
}
