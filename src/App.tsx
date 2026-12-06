import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChapterMap } from './components/ChapterMap';
import { GameView } from './components/GameView';
import { HomeScreen } from './components/HomeScreen';
import { SettingsModal } from './components/SettingsModal';
import { SoundEngine } from './game/audio';
import type { GameApi } from './game/GameCanvas';
import { getLevel, LEVELS } from './game/levels';
import {
  loadSave,
  persistSave,
  recordLevelClear,
  resetSaveData,
  type GameSettings,
  type SaveData,
} from './game/storage';
import type { ChapterId } from './game/types';
import { initIOSPlatform, setHapticsEnabled } from './platform/ios';
import type { SmashSnapshot } from './vite-env';

type Screen = 'home' | 'map' | 'play';

const emptySnapshot = (level: number): SmashSnapshot => ({
  level,
  targetsLeft: 0,
  jadesLeft: 0,
  inkBodies: 0,
  collisions: 0,
  phase: 'play',
  failReason: null,
  drawing: false,
  thrown: false,
  ink: 1,
  idleMs: 0,
  maxSpeed: 0,
});

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>('home');
  const [levelNumber, setLevelNumber] = useState<number>(() =>
    Math.min(LEVELS.length, loadSave().unlockedMax),
  );
  const [mapChapter, setMapChapter] = useState<ChapterId>(1);
  const [showSettings, setShowSettings] = useState(false);

  const apiRef = useRef<GameApi | null>(null);
  const audio = useMemo(
    () => new SoundEngine({ sfx: save.settings.sfx, bgm: save.settings.bgm }),
    // Create a single shared SoundEngine for the lifetime of the app
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    void initIOSPlatform();
    return () => audio.dispose();
  }, [audio]);

  useEffect(() => {
    audio.updateConfig({ sfx: save.settings.sfx, bgm: save.settings.bgm });
    setHapticsEnabled(save.settings.haptics);
  }, [audio, save.settings]);

  const updateSettings = useCallback((nextSettings: GameSettings) => {
    setSave((prev) => {
      const next: SaveData = { ...prev, settings: nextSettings };
      persistSave(next);
      return next;
    });
  }, []);

  const handleResetSave = useCallback(() => {
    const fresh = resetSaveData();
    setSave(fresh);
    setLevelNumber(1);
    setMapChapter(1);
  }, []);

  const startLevel = useCallback(
    (index1Based: number) => {
      audio.unlock();
      audio.uiTap();
      const clamped = Math.max(1, Math.min(LEVELS.length, index1Based));
      setLevelNumber(clamped);
      setMapChapter(getLevel(clamped).chapter);
      setScreen('play');
    },
    [audio],
  );

  const handleContinue = useCallback(() => {
    const target = Math.min(LEVELS.length, save.unlockedMax);
    startLevel(target);
  }, [save.unlockedMax, startLevel]);

  const handleOpenMap = useCallback(() => {
    audio.unlock();
    audio.uiTap();
    setMapChapter(getLevel(levelNumber).chapter);
    setScreen('map');
  }, [audio, levelNumber]);

  const handleLevelComplete = useCallback((stars: 1 | 2 | 3, inkRatio: number) => {
    let out = { isNewBestInk: false, isNewBestStars: false };
    setSave((prev) => {
      const res = recordLevelClear(prev, levelNumber, stars, inkRatio, LEVELS.length);
      out = { isNewBestInk: res.isNewBestInk, isNewBestStars: res.isNewBestStars };
      return res.next;
    });
    return out;
  }, [levelNumber]);

  const level = getLevel(levelNumber);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    window.__smash = {
      setLevel: (index0Based: number) => startLevel(index0Based + 1),
      reset: () => startLevel(levelNumber),
      snapshot: () => apiRef.current?.snapshot() ?? emptySnapshot(level.index),
      clientFromWorld: (x: number, y: number) => apiRef.current?.clientFromWorld(x, y) ?? { x, y },
    };
    return () => {
      delete window.__smash;
    };
  }, [level.index, levelNumber, startLevel]);

  return (
    <>
      {screen === 'home' && (
        <HomeScreen
          save={save}
          onContinue={handleContinue}
          onOpenMap={handleOpenMap}
          onOpenSettings={() => {
            audio.unlock();
            audio.uiTap();
            setShowSettings(true);
          }}
        />
      )}

      {screen === 'map' && (
        <ChapterMap
          save={save}
          initialChapter={mapChapter}
          onSelectLevel={startLevel}
          onBack={() => {
            audio.uiTap();
            setScreen('home');
          }}
          onOpenSettings={() => {
            audio.uiTap();
            setShowSettings(true);
          }}
        />
      )}

      {screen === 'play' && (
        <GameView
          level={level}
          audio={audio}
          settings={save.settings}
          apiRef={apiRef}
          onUpdateSettings={updateSettings}
          onBackToMap={handleOpenMap}
          onLevelComplete={handleLevelComplete}
          onNextLevel={() => startLevel(levelNumber + 1)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={save.settings}
          onChange={updateSettings}
          onResetSave={handleResetSave}
          onClose={() => {
            audio.uiTap();
            setShowSettings(false);
          }}
        />
      )}
    </>
  );
}
