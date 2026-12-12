import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './constants';
import { noopPlatform } from './ports';
import { createSession } from './session';
import { defaultBackend } from './nativeStorage';
import { createStorage } from './storage';
import { initLanguage } from './i18n';
import { perfEnabled } from './perfStats';
import { createSettingsStore, installSettings } from './settings';
import { audio } from './audioEngine';
import { createPhaserHost, gameTicker } from './phaserHost';
import { GameScene } from './scene/GameScene';
import { PreloadScene } from './scene/PreloadScene';
import { TutorialScene } from './scene/TutorialScene';
import { ShopScene } from './scene/ShopScene';
import { StartScene, type StartSceneData } from './scene/StartScene';

/**
 * Boot: load the saved balance/records, then always show the start screen
 * (spec 5.4: a run is never saved). Date.now() is fine here (apps/game); core
 * stays deterministic via the seed.
 */
async function boot(): Promise<void> {
  const session = createSession({
    storage: createStorage(defaultBackend()),
    platform: noopPlatform,
    seed: () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) & 0x7fffffff,
  });
  await session.init();

  // Language from the device locale; settings (music volume, animations) from storage.
  // `?perf&lang=en` forces a language for testing; players always get the device locale.
  const forced = perfEnabled(import.meta.env.MODE, window.location.search)
    ? new URLSearchParams(window.location.search).get('lang')
    : null;
  initLanguage(forced ?? navigator.language);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const settings = createSettingsStore(defaultBackend(), reducedMotion);
  await settings.load();
  installSettings(settings);

  const phaser = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#0b0d12',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  });

  audio.setHost(createPhaserHost(phaser));
  audio.attach(gameTicker(phaser));
  const applyVolumes = (st: Readonly<{ musicVolume: number; sfxVolume: number }>): void =>
    audio.setVolumes({ music: st.musicVolume, sfx: st.sfxVolume });
  applyVolumes(settings.get());
  settings.subscribe(applyVolumes);

  const data: StartSceneData = { session };
  phaser.scene.add('GameScene', GameScene, false);
  phaser.scene.add('StartScene', StartScene, false);
  phaser.scene.add('TutorialScene', TutorialScene, false);
  phaser.scene.add('ShopScene', ShopScene, false);
  phaser.scene.add('PreloadScene', PreloadScene, true, data);
}

void boot();
