import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Eye,
  Footprints,
  Mail,
  Map as MapIcon,
  Moon,
  Music,
  Sparkles,
  Sun,
  Sunset,
  VolumeX,
  X,
} from 'lucide-react';
import { DirectoryDrawer } from './components/DirectoryDrawer';
import { WorkShowcaseModal } from './components/WorkShowcaseModal';
import { ISLAND_WORKS, OWNER_PROFILE } from './data/islands';
import {
  CameraMode,
  IslandWorld,
  LabelProjection,
  PlayerScreenAnchor,
  TimeOfDay,
} from './scene/IslandWorld';
import { WORK_TYPE_META } from './types/island';
import { soundEngine } from './utils/sound';

function getTimeOfDayFromClock(): TimeOfDay {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 16) return 'day';
  if (hour >= 16 && hour < 19) return 'sunset';
  return 'night';
}

const IDLE_OVERVIEW_MS = 15000;
const CONTACT_EMAIL = 'ajenny867523@gmail.com';
const IDLE_INVITE_LINES = [
  '快來找我玩～點點我或島嶼一起互動吧！',
  '點點帕恰恰就可以聯絡到 Jenny 喔！',
  '用方向鍵或點擊島嶼，帶我去探險吧！',
];

type PochaccoBubbleMode = 'none' | 'intro' | 'contact' | 'idle-invite';

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<IslandWorld | null>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const greetingBubbleRef = useRef<HTMLDivElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => getTimeOfDayFromClock());
  const initialMoodRef = useRef<TimeOfDay>(timeOfDay);
  const [soundOn, setSoundOn] = useState(true);
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const [bubbleMode, setBubbleMode] = useState<PochaccoBubbleMode>('none');
  const [idleInviteIdx, setIdleInviteIdx] = useState(0);
  const [emailCopied, setEmailCopied] = useState(false);
  const [modalIndex, setModalIndex] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const introCancelledRef = useRef<boolean>(false);
  const cameraModeRef = useRef<CameraMode>('overview');
  const modalOpenRef = useRef<boolean>(false);
  const bubbleModeRef = useRef<PochaccoBubbleMode>('none');
  const playerAnchorRef = useRef<PlayerScreenAnchor>({
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 640,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.42 : 320,
    visible: true,
  });

  const setBubble = useCallback((mode: PochaccoBubbleMode) => {
    bubbleModeRef.current = mode;
    setBubbleMode(mode);
  }, []);

  const activeWork = ISLAND_WORKS[activeIndex] || ISLAND_WORKS[0];
  const activeMeta = WORK_TYPE_META[activeWork.type];
  const toastQuote = activeWork.npcQuote || null;

  const markUserActive = useCallback(
    (dismissBubble = false) => {
      lastActivityRef.current = Date.now();
      introCancelledRef.current = true;
      soundEngine.unlockAndStartBgm();
      if (dismissBubble) {
        setBubble('none');
      }
    },
    [setBubble]
  );

  const handleOpenWork = useCallback(
    (idx: number) => {
      markUserActive(true);
      soundEngine.playOpenWork();
      setModalIndex(idx);
    },
    [markUserActive]
  );

  const handleWalkTo = useCallback(
    (idx: number) => {
      markUserActive(true);
      soundEngine.playClick();
      worldRef.current?.walkToIsland(idx);
    },
    [markUserActive]
  );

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

  // Subscribe to BGM playback status + unlock gentle BGM on first user gesture
  useEffect(() => {
    const unsub = soundEngine.onBgmStateChange(setBgmPlaying);
    const onFirstGesture = () => {
      lastActivityRef.current = Date.now();
      soundEngine.unlockAndStartBgm();
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    window.addEventListener('wheel', onFirstGesture, { passive: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true });
    window.addEventListener('touchend', onFirstGesture, { passive: true });
    window.addEventListener('click', onFirstGesture, { passive: true });
    return () => {
      unsub();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      window.removeEventListener('wheel', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      window.removeEventListener('touchend', onFirstGesture);
      window.removeEventListener('click', onFirstGesture);
    };
  }, []);

  // Initialize Three.js Archipelago World + Opening Cinematic Intro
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
          cameraModeRef.current = mode;
          setCameraMode(mode);
        },
        onIslandClick: (index, isAlreadyHere) => {
          lastActivityRef.current = Date.now();
          introCancelledRef.current = true;
          setBubble('none');
          if (isAlreadyHere) {
            soundEngine.playOpenWork();
            setModalIndex(index);
          } else {
            soundEngine.playClick();
            world.walkToIsland(index);
          }
        },
        onPlayerClick: () => {
          lastActivityRef.current = Date.now();
          introCancelledRef.current = true;
          soundEngine.unlockAndStartBgm();
          soundEngine.playGreeting();
          setEmailCopied(false);
          setBubble('contact');
        },
        onIdleInviteChange: (inviting) => {
          if (modalOpenRef.current) return;
          if (inviting) {
            if (bubbleModeRef.current === 'none') {
              setIdleInviteIdx((prev) => (prev + 1) % IDLE_INVITE_LINES.length);
              setBubble('idle-invite');
            }
          } else if (bubbleModeRef.current === 'idle-invite') {
            setBubble('none');
          }
        },
        onArriveIsland: () => {
          soundEngine.playArrive();
        },
        onUserSceneInteraction: () => {
          lastActivityRef.current = Date.now();
          introCancelledRef.current = true;
          if (bubbleModeRef.current !== 'contact') {
            setBubble('none');
          }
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
        onUpdatePlayerAnchor: (anchor: PlayerScreenAnchor) => {
          playerAnchorRef.current = anchor;
          const el = greetingBubbleRef.current;
          if (!el) return;
          if (!anchor.visible) {
            el.style.opacity = '0';
          } else {
            el.style.opacity = '1';
            el.style.transform = `translate3d(${anchor.x}px, ${anchor.y}px, 0) translate(-50%, -100%)`;
          }
        },
      },
      initialMoodRef.current
    );

    worldRef.current = world;

    // Opening choreography:
    // 0.0s ~ 1.5s: Scenic panoramic overview of the archipelago
    // 1.5s: Smoothly zoom into Pochacco (Jenny) waving hello!
    // 2.3s: Pop open Pochacco's warm greeting bubble above her head!
    const zoomTimer = window.setTimeout(() => {
      if (introCancelledRef.current || modalOpenRef.current) return;
      lastActivityRef.current = Date.now();
      world.focusGreetingPochacco();
    }, 1500);

    const bubbleTimer = window.setTimeout(() => {
      if (introCancelledRef.current || modalOpenRef.current) return;
      lastActivityRef.current = Date.now();
      setBubble('intro');
      soundEngine.playGreeting();
    }, 2350);

    return () => {
      window.clearTimeout(zoomTimer);
      window.clearTimeout(bubbleTimer);
      world.dispose();
      worldRef.current = null;
    };
  }, [setBubble]);

  // Sync modal open state with Three.js keyboard handler & smoothly duck BGM during work videos/games
  useEffect(() => {
    const isOpen = modalIndex !== null || drawerOpen;
    modalOpenRef.current = isOpen;
    worldRef.current?.setModalOpen(isOpen);
    soundEngine.setBgmDucked(modalIndex !== null);
    if (isOpen) {
      lastActivityRef.current = Date.now();
      setBubble('none');
    }
  }, [modalIndex, drawerOpen, setBubble]);

  // Idle attract mode: after 15s without interaction on the 3D map, gently glide back to scenic overview!
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (modalOpenRef.current) {
        lastActivityRef.current = Date.now();
        return;
      }
      if (worldRef.current?.isWalking()) {
        lastActivityRef.current = Date.now();
        return;
      }
      if (
        cameraModeRef.current === 'follow' &&
        Date.now() - lastActivityRef.current >= IDLE_OVERVIEW_MS
      ) {
        if (bubbleModeRef.current !== 'idle-invite') {
          setBubble('none');
        }
        worldRef.current?.setCameraMode('overview', true);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [setBubble]);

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
    markUserActive(false);
    const order: TimeOfDay[] = ['day', 'sunset', 'night'];
    const next = order[(order.indexOf(timeOfDay) + 1) % order.length];
    setTimeOfDay(next);
    soundEngine.playToggleTheme(next === 'night');
    worldRef.current?.setTimeOfDay(next);
  };

  const handleToggleOverview = () => {
    markUserActive(true);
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
    lastActivityRef.current = Date.now();
    // If sound is enabled but browser autoplay hadn't unlocked BGM yet, clicking starts BGM immediately!
    if (soundOn && !bgmPlaying && modalIndex === null) {
      soundEngine.unlockAndStartBgm();
      soundEngine.playClick();
      return;
    }
    const next = !soundOn;
    setSoundOn(next);
    soundEngine.setEnabled(next);
    if (next) soundEngine.playClick();
  };

  const handleDismissGreeting = () => {
    markUserActive(true);
    soundEngine.playClick();
  };

  const handleOpenContactFromBubble = () => {
    markUserActive(false);
    soundEngine.playGreeting();
    setEmailCopied(false);
    worldRef.current?.triggerContactWave();
    setBubble('contact');
  };

  const handleCopyEmail = () => {
    markUserActive(false);
    soundEngine.playClick();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(CONTACT_EMAIL).catch(() => {});
    }
    setEmailCopied(true);
    window.setTimeout(() => setEmailCopied(false), 2400);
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
              className={`island-label-pill ${isActive ? 'is-active' : ''} ${
                bubbleMode !== 'none' && idx === activeIndex ? 'is-hidden-for-greeting' : ''
              }`}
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

      {/* 3D-Anchored 帕恰恰 (Jenny) Speech Bubble: Intro Greeting / Click Contact / Standing Idle Invite */}
      {bubbleMode !== 'none' && modalIndex === null && !drawerOpen && (
        <div
          ref={greetingBubbleRef}
          className={`pochacco-greeting-bubble ${
            bubbleMode === 'idle-invite' ? 'is-idle-invite' : ''
          }`}
          style={{
            transform: `translate3d(${playerAnchorRef.current.x}px, ${playerAnchorRef.current.y}px, 0) translate(-50%, -100%)`,
          }}
          role="status"
          aria-live="polite"
        >
          {bubbleMode === 'intro' && (
            <>
              <div className="greeting-header">
                <span className="greeting-badge">🐾 Jenny · 島主帕恰恰</span>
                <button
                  className="greeting-close-btn"
                  onClick={handleDismissGreeting}
                  aria-label="關閉打招呼視窗"
                >
                  <X size={13} />
                </button>
              </div>
              <p className="greeting-title">嗨～歡迎來到 Jenny 的創作群島！</p>
              <p className="greeting-desc">
                點擊島嶼過橋或用方向鍵散步，點擊帕恰恰也可以聯絡我喔！
              </p>
              <button className="greeting-cta-btn" onClick={handleDismissGreeting}>
                <Sparkles size={13} />
                <span>開始探險</span>
              </button>
            </>
          )}

          {bubbleMode === 'contact' && (
            <>
              <div className="greeting-header">
                <span className="greeting-badge">🐾 Jenny · 島主帕恰恰</span>
                <button
                  className="greeting-close-btn"
                  onClick={handleDismissGreeting}
                  aria-label="關閉聯絡視窗"
                >
                  <X size={13} />
                </button>
              </div>
              <p className="greeting-title">有問題都可以找我喔！</p>
              <p className="greeting-desc">
                對作品、互動教學設計有疑問，或想交流合作，歡迎直接寫信給我：
              </p>
              <div className="contact-mail-box">
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('來自《Jenny的創作群島》的訪客訊息')}`}
                  className="contact-mail-link"
                  onClick={() => markUserActive(false)}
                >
                  <Mail size={14} />
                  <span>{CONTACT_EMAIL}</span>
                </a>
                <button
                  type="button"
                  className={`contact-copy-btn ${emailCopied ? 'is-copied' : ''}`}
                  onClick={handleCopyEmail}
                  title="複製 Email"
                >
                  {emailCopied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{emailCopied ? '已複製' : '複製'}</span>
                </button>
              </div>
            </>
          )}

          {bubbleMode === 'idle-invite' && (
            <button
              type="button"
              className="idle-invite-trigger"
              onClick={handleOpenContactFromBubble}
              title="點擊找帕恰恰互動或聯絡 Jenny"
            >
              <span className="idle-invite-dot">🐾</span>
              <span className="idle-invite-text">{IDLE_INVITE_LINES[idleInviteIdx]}</span>
            </button>
          )}

          <span className="greeting-tail" aria-hidden="true" />
        </div>
      )}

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
          className={`icon-circle-btn music-toggle-btn ${
            soundOn && bgmPlaying ? 'is-music-playing' : ''
          }`}
          onClick={handleToggleSound}
          title={
            !soundOn
              ? '開啟島嶼輕音樂與音效'
              : bgmPlaying
              ? '島嶼輕音樂播放中（點擊靜音）'
              : '點擊開始播放島嶼輕音樂'
          }
          aria-label={soundOn ? '切換島嶼輕音樂與音效' : '開啟島嶼輕音樂與音效'}
        >
          {!soundOn ? (
            <VolumeX size={17} />
          ) : bgmPlaying ? (
            <span className="music-eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          ) : (
            <Music size={17} />
          )}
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
        onWalkToIsland={handleWalkTo}
      />
    </div>
  );
};

export default App;
