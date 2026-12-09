import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Footprints,
  Map as MapIcon,
  Moon,
  Sparkles,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DirectoryDrawer } from './components/DirectoryDrawer';
import { WorkShowcaseModal } from './components/WorkShowcaseModal';
import { ISLAND_WORKS, OWNER_PROFILE } from './data/islands';
import { CameraMode, IslandWorld, LabelProjection, TimeOfDay } from './scene/IslandWorld';
import { WORK_TYPE_META } from './types/island';
import { soundEngine } from './utils/sound';

function getTimeOfDayFromClock(): TimeOfDay {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 16) return 'day';
  if (hour >= 16 && hour < 19) return 'sunset';
  return 'night';
}

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<IslandWorld | null>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => getTimeOfDayFromClock());
  const initialMoodRef = useRef<TimeOfDay>(timeOfDay);
  const [soundOn, setSoundOn] = useState(true);
  const [modalIndex, setModalIndex] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeWork = ISLAND_WORKS[activeIndex] || ISLAND_WORKS[0];
  const activeMeta = WORK_TYPE_META[activeWork.type];
  const toastQuote = activeWork.npcQuote || null;

  const handleOpenWork = useCallback((idx: number) => {
    soundEngine.playOpenWork();
    setModalIndex(idx);
  }, []);

  const handleWalkTo = useCallback((idx: number) => {
    soundEngine.playClick();
    worldRef.current?.walkToIsland(idx);
  }, []);

  const handleLabelClick = useCallback(
    (idx: number) => {
      if (idx === activeIndex && cameraMode === 'follow') {
        handleOpenWork(idx);
      } else {
        handleWalkTo(idx);
      }
    },
    [activeIndex, cameraMode, handleOpenWork, handleWalkTo]
  );

  // Initialize Three.js Archipelago World
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const world = new IslandWorld(
      container,
      ISLAND_WORKS,
      {
        onActiveIslandChange: (index) => {
          setActiveIndex(index);
        },
        onCameraModeChange: (mode) => {
          setCameraMode(mode);
        },
        onIslandClick: (index, isAlreadyHere) => {
          if (isAlreadyHere) {
            soundEngine.playOpenWork();
            setModalIndex(index);
          } else {
            soundEngine.playClick();
            world.walkToIsland(index);
          }
        },
        onArriveIsland: () => {
          soundEngine.playArrive();
        },
        onUpdateLabels: (projections: LabelProjection[]) => {
          for (const p of projections) {
            const el = labelRefs.current[p.index];
            if (!el) continue;
            if (!p.visible) {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
            } else {
              el.style.opacity = '1';
              el.style.pointerEvents = 'auto';
              el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%)`;
            }
          }
        },
      },
      initialMoodRef.current
    );

    worldRef.current = world;
    return () => {
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  // Sync modal open state with Three.js keyboard handler
  useEffect(() => {
    worldRef.current?.setModalOpen(modalIndex !== null || drawerOpen);
  }, [modalIndex, drawerOpen]);

  // Enter key opens the currently active island's work showcase!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalIndex !== null || drawerOpen) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleOpenWork(activeIndex);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, modalIndex, drawerOpen, handleOpenWork]);

  const handleCycleTimeOfDay = () => {
    const order: TimeOfDay[] = ['day', 'sunset', 'night'];
    const next = order[(order.indexOf(timeOfDay) + 1) % order.length];
    setTimeOfDay(next);
    soundEngine.playToggleTheme(next === 'night');
    worldRef.current?.setTimeOfDay(next);
  };

  const handleToggleOverview = () => {
    soundEngine.playClick();
    const nextMode: CameraMode = cameraMode === 'overview' ? 'follow' : 'overview';
    worldRef.current?.setCameraMode(nextMode);
  };

  const handlePrevStation = () => {
    const prev = (activeIndex - 1 + ISLAND_WORKS.length) % ISLAND_WORKS.length;
    handleWalkTo(prev);
  };

  const handleNextStation = () => {
    const next = (activeIndex + 1) % ISLAND_WORKS.length;
    handleWalkTo(next);
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundEngine.enabled = next;
    if (next) soundEngine.playClick();
  };

  return (
    <div
      className={`app-shell ${
        timeOfDay === 'night'
          ? 'theme-night'
          : timeOfDay === 'sunset'
          ? 'theme-day theme-sunset'
          : 'theme-day'
      }`}
    >
      {/* Fullscreen 3D Canvas */}
      <div ref={mountRef} className="canvas-container" />

      {/* 3D-Projected Floating Island Pill Labels (just like screenshot #1 & #2!) */}
      <div className="floating-labels-layer" aria-hidden={modalIndex !== null}>
        {ISLAND_WORKS.map((work, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={work.id}
              ref={(el) => {
                labelRefs.current[idx] = el;
              }}
              className={`island-label-pill ${isActive ? 'is-active' : ''}`}
              onClick={() => handleLabelClick(idx)}
              title={
                isActive
                  ? `點擊開啟《${work.title}》`
                  : `點擊過橋前往《${work.title}》`
              }
            >
              <span
                className="label-num"
                style={{ backgroundColor: work.accentColor }}
              >
                {work.code}
              </span>
              <span className="label-text">{work.title}</span>
            </button>
          );
        })}
      </div>

      {/* Top-Left Brand & Directory Trigger */}
      <header className="hud-top-left">
        <div className="brand-card">
          <div className="brand-title-row">
            <span className="brand-icon">🏝️</span>
            <div>
              <h1>{OWNER_PROFILE.islandBrand}</h1>
              <p>{OWNER_PROFILE.islandSubtitle}</p>
            </div>
          </div>
          <button
            className="directory-trigger"
            onClick={() => {
              soundEngine.playClick();
              setDrawerOpen(true);
            }}
          >
            <Compass size={15} />
            <span>作品目錄 ({ISLAND_WORKS.length - 1})</span>
          </button>
        </div>
      </header>

      {/* Top-Right Compact Controls Guide & Sound Toggle */}
      <div className="hud-top-right">
        <div className="controls-hint-pill">
          <span><Footprints size={13} /> WASD 散步</span>
          <span className="hint-sep">·</span>
          <span>點擊島嶼過橋</span>
          <span className="hint-sep">·</span>
          <span>拖曳旋轉視角</span>
        </div>
        <button
          className="icon-circle-btn"
          onClick={handleToggleSound}
          title={soundOn ? '關閉音效' : '開啟音效'}
          aria-label={soundOn ? '關閉音效' : '開啟音效'}
        >
          {soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
      </div>

      {/* Bottom Floating Interaction Bar & Navigation Dock */}
      <div className="hud-bottom-stack">
        {/* Current Island Spotlight Card + Enter Work CTA */}
        <div className="island-spotlight-bar">
          <div className="spotlight-info">
            <span
              className="spotlight-code"
              style={{ backgroundColor: activeWork.accentColor }}
            >
              {activeWork.code}
            </span>
            <div className="spotlight-text">
              <div className="spotlight-head">
                <strong>{activeWork.title}</strong>
                <span
                  className="spotlight-type"
                  style={{ color: activeMeta.color, backgroundColor: activeMeta.bg }}
                >
                  {activeMeta.emoji} {activeMeta.shortLabel}
                </span>
              </div>
              {toastQuote && <div className="spotlight-quote">💬 {toastQuote}</div>}
            </div>
          </div>
          <button
            className="enter-work-btn"
            style={{ backgroundColor: activeWork.accentColor }}
            onClick={() => handleOpenWork(activeIndex)}
          >
            <Sparkles size={15} />
            <span>
              {activeWork.type === 'hub'
                ? '島主介紹'
                : activeWork.type === 'gemini-game'
                ? '開始遊玩'
                : '查看作品'}
            </span>
            <kbd>Enter</kbd>
          </button>
        </div>

        {/* Classic Floating Pill Navigation Dock (matching reference screenshot!) */}
        <nav className="bottom-dock" aria-label="島嶼導覽列">
          <button className="dock-btn" onClick={handlePrevStation}>
            <ChevronLeft size={18} />
            <span>上一站</span>
          </button>

          <button
            className={`dock-btn ${cameraMode === 'overview' ? 'is-selected' : ''}`}
            onClick={handleToggleOverview}
          >
            {cameraMode === 'overview' ? <Eye size={18} /> : <MapIcon size={18} />}
            <span>{cameraMode === 'overview' ? '近看角色' : '全島總覽'}</span>
          </button>

          <button className="dock-btn" onClick={handleNextStation}>
            <ChevronRight size={18} />
            <span>下一站</span>
          </button>

          <div className="dock-divider" />

          <button
            className={`dock-btn ${timeOfDay === 'night' ? 'is-night-active' : timeOfDay === 'sunset' ? 'is-selected' : ''}`}
            onClick={handleCycleTimeOfDay}
            title="點擊切換：白天 → 傍晚 → 夜晚"
          >
            {timeOfDay === 'day' ? (
              <Sun size={18} />
            ) : timeOfDay === 'sunset' ? (
              <Sunset size={18} />
            ) : (
              <Moon size={18} />
            )}
            <span>{timeOfDay === 'day' ? '白天' : timeOfDay === 'sunset' ? '傍晚' : '夜晚'}</span>
          </button>
        </nav>
      </div>

      {/* Directory Drawer */}
      <DirectoryDrawer
        open={drawerOpen}
        works={ISLAND_WORKS}
        activeIndex={activeIndex}
        onClose={() => setDrawerOpen(false)}
        onWalkTo={handleWalkTo}
        onOpenWork={handleOpenWork}
      />

      {/* Theater Showcase Modal */}
      <WorkShowcaseModal
        works={ISLAND_WORKS}
        owner={OWNER_PROFILE}
        selectedIndex={modalIndex}
        onClose={() => setModalIndex(null)}
        onSelectWork={(idx) => {
          soundEngine.playClick();
          setModalIndex(idx);
          setActiveIndex(idx);
          worldRef.current?.walkToIsland(idx);
        }}
        onWalkToIsland={handleWalkTo}
      />
    </div>
  );
};

export default App;
