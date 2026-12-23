import type Phaser from 'phaser';
import type { Rect } from './layout';
import { getSettings } from '../settings';
import { motionTween } from './motion';
import { PART_NAMES, RIGS, idleExtra, idleSpec, partTextureKey, poseFor, type Facing } from './rigData';
import type { PartName, Pose, RigKind } from './rigData';

const POSE_MS = 180;
const LOOP_POSES: ReadonlySet<Pose> = new Set<Pose>(['happy', 'brawl', 'needy', 'upset']);

/** Cut-out character: body, head and two arms assembled in a figure box, posed with tweens. */
export class CharacterRig {
  readonly kind: RigKind;
  readonly container: Phaser.GameObjects.Container;
  private readonly parts: Record<PartName, Phaser.GameObjects.Image>;
  private tweens: Phaser.Tweens.Tween[] = [];

  constructor(private readonly scene: Phaser.Scene, kind: RigKind) {
    this.kind = kind;
    const spec = RIGS[kind];
    this.container = scene.add.container(0, 0);
    const parts = {} as Record<PartName, Phaser.GameObjects.Image>;
    for (const name of PART_NAMES) {
      const s = spec.parts[name];
      const img = scene.add.image(s.x, s.y, partTextureKey(kind, name)).setOrigin(s.originX, s.originY);
      if (name === 'armR') img.setFlipX(true);
      this.container.add(img);
      parts[name] = img;
    }
    this.parts = parts;
  }

  /** Fits the figure box into `rect`, keeping proportions, centred horizontally, bottom- (default) or centre-aligned. */
  place(rect: Rect, anchorBottom = true): void {
    const spec = RIGS[this.kind];
    const scale = Math.min(rect.w / spec.w, rect.h / spec.h);
    const x = rect.x + (rect.w - spec.w * scale) / 2;
    const y = anchorBottom ? rect.y + rect.h - spec.h * scale : rect.y + (rect.h - spec.h * scale) / 2;
    this.container.setPosition(x, y).setScale(scale);
  }

  /** Arm angles are outward-positive; the right arm is the flipX copy, so it takes the negated angle. */
  private angleFor(part: PartName, angle: number): number {
    return part === 'armR' ? -angle : angle;
  }

  private killTweens(): void {
    for (const t of this.tweens) t.stop();
    this.tweens = [];
  }

  private resetLayout(): void {
    for (const name of PART_NAMES) {
      this.parts[name].angle = 0;
      this.parts[name].y = RIGS[this.kind].parts[name].y;
    }
  }

  private add(config: Phaser.Types.Tweens.TweenBuilderConfig): void {
    const t = motionTween(this.scene, config);
    if (t) this.tweens.push(t);
  }

  setPose(pose: Pose): void {
    this.killTweens();
    const target = poseFor(this.kind, pose);
    const loop = LOOP_POSES.has(pose);
    if (loop) this.resetLayout();
    if (loop && getSettings().animationsDisabled) {
      // motionTween skips looping tweens when animations are off: show the static end pose instead.
      for (const name of PART_NAMES) {
        this.parts[name].angle = this.angleFor(name, target[name].angle);
        this.parts[name].y = RIGS[this.kind].parts[name].y + target[name].dy;
      }
      return;
    }
    for (const name of PART_NAMES) {
      this.add({
        targets: this.parts[name],
        angle: this.angleFor(name, target[name].angle),
        y: RIGS[this.kind].parts[name].y + target[name].dy,
        duration: POSE_MS,
        ease: 'Sine.easeInOut',
        ...(loop ? { yoyo: true, repeat: -1 } : {}),
      });
    }
  }

  private facing: Facing = 0;

  /** Omitted `facing` keeps the last one, so a restart after a reaction keeps a buddy's lean. */
  startIdle(phaseMs: number, facing: Facing = this.facing): void {
    this.facing = facing;
    this.killTweens();
    this.resetLayout();
    const spec = idleSpec(this.kind);
    const delay = phaseMs % spec.periodMs;
    const half = spec.periodMs / 2;
    const swing: Record<PartName, number> = { body: 0, head: spec.headAngle, armL: spec.armAngle, armR: spec.armAngle };
    for (const name of PART_NAMES) {
      this.add({
        targets: this.parts[name],
        y: RIGS[this.kind].parts[name].y + spec.bodyDy,
        angle: this.angleFor(name, swing[name]),
        duration: half,
        delay,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1,
      });
    }
    for (const x of idleExtra(this.kind, facing)) {
      const base = RIGS[this.kind].parts[x.part];
      this.add({
        targets: this.parts[x.part],
        ...(x.property === 'angle' ? { angle: this.angleFor(x.part, x.amplitude) } : { y: base.y + x.amplitude }),
        duration: x.periodMs / 2,
        delay,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1,
      });
    }
  }

  stop(): void {
    this.killTweens();
    this.resetLayout();
    this.setTint(null);
  }

  setTint(color: number | null): void {
    for (const name of PART_NAMES) {
      if (color === null) this.parts[name].clearTint();
      else this.parts[name].setTint(color);
    }
  }

  setVisible(v: boolean): void {
    this.container.setVisible(v);
  }

  destroy(): void {
    this.killTweens();
    this.container.destroy();
  }
}
