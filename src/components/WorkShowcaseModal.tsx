import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  Gamepad2,
  Globe,
  Images,
  Maximize2,
  Play,
  RotateCcw,
  Wrench,
  X,
} from 'lucide-react';
import { IslandWork, OwnerProfile, WORK_TYPE_META } from '../types/island';
import { JennyWorld3DGame } from './JennyWorld3DGame';

interface WorkShowcaseModalProps {
  works: IslandWork[];
  owner: OwnerProfile;
  selectedIndex: number | null;
  onClose: () => void;
  onSelectWork: (index: number) => void;
  onWalkToIsland: (index: number) => void;
}

/**
 * Interactive animated Kodu-style mini canvas preview when no videoUrl is supplied yet.
 */
const KoduAnimatedPreview: React.FC<{ work: IslandWork }> = ({ work }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;

      // Sky gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0f2933');
      bg.addColorStop(1, '#1a4a42');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Stylized isometric green terrain hills
      ctx.fillStyle = '#2d6a4f';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.68);
      for (let x = 0; x <= w; x += 24) {
        const y = h * 0.66 + Math.sin(x * 0.015 + 0.6) * 18 + Math.cos(x * 0.03) * 8;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Grid blocks (Kodu terrain feel)
      ctx.fillStyle = '#40916c';
      for (let i = 0; i < 6; i++) {
        const bx = 65 + i * 95;
        const by = h * 0.68 + Math.sin(i * 1.4) * 14;
        ctx.fillRect(bx, by, 54, 18);
        ctx.fillStyle = '#52b788';
        ctx.fillRect(bx, by - 8, 54, 8);
        ctx.fillStyle = '#40916c';
      }

      // Floating red energy apples
      for (let i = 0; i < 3; i++) {
        const ax = 150 + i * 165;
        const ay = h * 0.48 + Math.sin(t * 2.5 + i * 1.8) * 10;
        ctx.save();
        ctx.fillStyle = '#ff595e';
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#ff595e';
        ctx.beginPath();
        ctx.arc(ax, ay, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Cute hovering Kodu robot moving across the stage
      const kx = w * 0.5 + Math.sin(t * 0.9) * (w * 0.28);
      const ky = h * 0.52 + Math.cos(t * 2.4) * 9;

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(kx, h * 0.72, 24, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hover glow
      ctx.save();
      ctx.fillStyle = '#6ee7b7';
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#10b981';
      ctx.beginPath();
      ctx.ellipse(kx, ky + 18, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Dome body
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(kx, ky, 26, Math.PI, 0);
      ctx.lineTo(kx + 26, ky + 10);
      ctx.lineTo(kx - 26, ky + 10);
      ctx.closePath();
      ctx.fill();

      // Eyes
      const dir = Math.cos(t * 0.9) >= 0 ? 1 : -1;
      for (const ox of [-7, 9]) {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(kx + ox + dir * 4, ky - 6, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(kx + ox + dir * 6, ky - 6, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Caption badge
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(16, 16, 255, 32, 999);
      ctx.fill();
      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
      ctx.fillText('🎬 Kodu 實機影片位置（目前為動態示範預覽）', 28, 36);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [work.id]);

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={340}
      className="kodu-preview-canvas"
    />
  );
};

export const WorkShowcaseModal: React.FC<WorkShowcaseModalProps> = ({
  works,
  owner,
  selectedIndex,
  onClose,
  onSelectWork,
  onWalkToIsland,
}) => {
  const [iframeKey, setIframeKey] = useState(0);
  const [activeSitePage, setActiveSitePage] = useState(0);
  const [activeEmbedTab, setActiveEmbedTab] = useState(0);
  const [koduTab, setKoduTab] = useState<'trailer' | 'gallery' | 'play3d' | 'play2d'>('trailer');
  const [galleryIdx, setGalleryIdx] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const modalBodyRef = useRef<HTMLDivElement | null>(null);
  const embedBoxRef = useRef<HTMLDivElement | null>(null);
  const trailerBoxRef = useRef<HTMLDivElement | null>(null);
  const galleryBoxRef = useRef<HTMLDivElement | null>(null);
  const play2dBoxRef = useRef<HTMLDivElement | null>(null);
  const filmstripRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const work = selectedIndex !== null ? works[selectedIndex] : null;

  useEffect(() => {
    setActiveSitePage(0);
    setActiveEmbedTab(0);
    setKoduTab('trailer');
    setGalleryIdx(0);
    setIframeKey((k) => k + 1);
    if (modalBodyRef.current) {
      modalBodyRef.current.scrollTop = 0;
    }
    if (selectedIndex !== null) {
      const btn = filmstripRefs.current[selectedIndex];
      btn?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [selectedIndex]);

  useEffect(() => {
    if (selectedIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIndex, onClose]);

  if (selectedIndex === null || !work) return null;

  const meta = WORK_TYPE_META[work.type];

  const handlePrev = () => {
    onSelectWork((selectedIndex - 1 + works.length) % works.length);
  };
  const handleNext = () => {
    onSelectWork((selectedIndex + 1) % works.length);
  };
  const toggleElementFullscreen = (el: HTMLElement | null) => {
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };
  const handleFullscreen = () => toggleElementFullscreen(stageRef.current);

  // Count works by category for Hub overview
  const typeCounts = works.reduce<Record<string, number>>((acc, w) => {
    if (w.type !== 'hub') {
      acc[w.type] = (acc[w.type] || 0) + 1;
    }
    return acc;
  }, {});

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="theater-modal" onClick={(e) => e.stopPropagation()}>
        {/* Top Modal Header */}
        <div className="modal-header">
          <div className="modal-title-group">
            <span
              className="modal-code-badge"
              style={{ backgroundColor: work.accentColor }}
            >
              {work.code}
            </span>
            <div>
              <div className="modal-title-row">
                <h2>{work.title}</h2>
                <span
                  className="modal-type-chip"
                  style={{ color: meta.color, backgroundColor: meta.bg }}
                >
                  {meta.emoji} {meta.label}
                </span>
              </div>
              <p className="modal-subtitle">{work.subtitle}</p>
            </div>
          </div>

          <div className="modal-header-actions">
            {work.externalUrl && (
              <a
                href={work.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="modal-ext-btn"
              >
                <ExternalLink size={15} />
                <span>{work.externalLabel || '開啟正式網站'}</span>
              </a>
            )}
            <button className="modal-close-btn" onClick={onClose} aria-label="關閉視窗">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="modal-body" ref={modalBodyRef}>
          {/* Left / Main Interactive Stage */}
          <div className="modal-stage" ref={stageRef}>
            {work.type === 'hub' && (
              <div className="hub-stage">
                <div className="hub-hero">
                  <div className="hub-avatar">🏝️</div>
                  <div>
                    <div className="hub-eyebrow">{owner.islandBrand} · 島主名片</div>
                    <h3>{owner.ownerName}</h3>
                    <div className="hub-role">{owner.ownerTitle}</div>
                  </div>
                </div>
                <p className="hub-bio">{owner.bio}</p>
                <div className="hub-motto">「{owner.motto}」</div>

                <div className="hub-stats-grid">
                  {(['gemini-game', 'kodu-game', 'gas-app', 'google-sites'] as const).map((t) => {
                    const m = WORK_TYPE_META[t];
                    return (
                      <div key={t} className="hub-stat-card">
                        <span className="hub-stat-emoji">{m.emoji}</span>
                        <div>
                          <div className="hub-stat-num">{typeCounts[t] || 0} 座島</div>
                          <div className="hub-stat-label">{m.shortLabel}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hub-skills">
                  {owner.skills.map((skill) => (
                    <span key={skill} className="hub-skill-pill">
                      {skill}
                    </span>
                  ))}
                </div>

                <div className="hub-jump-section">
                  <div className="hub-jump-title">🚀 選擇一座作品島出發：</div>
                  <div className="hub-jump-grid">
                    {works.slice(1).map((w, idx) => (
                      <button
                        key={w.id}
                        className="hub-jump-btn"
                        onClick={() => {
                          onClose();
                          onWalkToIsland(idx + 1);
                        }}
                      >
                        <span
                          className="hub-jump-dot"
                          style={{ backgroundColor: w.accentColor }}
                        >
                          {w.code}
                        </span>
                        <span className="hub-jump-name">{w.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {work.type !== 'hub' && work.type !== 'kodu-game' && (work.embedTabs?.length || (work.type === 'gemini-game' && work.embedUrl)) && (() => {
              const tabs = work.embedTabs;
              const currentTab = tabs ? tabs[activeEmbedTab] || tabs[0] : null;
              const frameSrc = currentTab ? currentTab.url : work.embedUrl!;
              const barTitle = currentTab ? currentTab.toolbarTitle : '互動網頁即時體驗';
              const tabExtUrl = currentTab?.externalUrl;
              const tabExtText = currentTab?.externalText || '新分頁開啟';

              return (
                <div className="kodu-stage">
                  {tabs && tabs.length > 1 && (
                    <div className="kodu-tab-bar" role="tablist">
                      {tabs.map((tab, idx) => (
                        <button
                          key={tab.label}
                          className={`kodu-tab-btn ${idx === activeEmbedTab ? 'active' : ''}`}
                          onClick={() => {
                            setActiveEmbedTab(idx);
                            setIframeKey((k) => k + 1);
                          }}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="embed-stage kodu-embed-stage" ref={embedBoxRef}>
                    <div className="embed-toolbar">
                      <div className="embed-status">
                        <Gamepad2 size={15} />
                        <span>{barTitle}</span>
                      </div>
                      <div className="embed-toolbar-btns">
                        {currentTab?.kind !== 'external-card' && currentTab?.kind !== 'document-preview' && (
                          <button onClick={() => setIframeKey((k) => k + 1)} title="重新載入">
                            <RotateCcw size={14} /> 重開
                          </button>
                        )}
                        <button
                          onClick={() => toggleElementFullscreen(embedBoxRef.current)}
                          title="全螢幕"
                        >
                          <Maximize2 size={14} /> 全螢幕
                        </button>
                        {tabExtUrl && (
                          <a href={tabExtUrl} target="_blank" rel="noopener noreferrer">
                            <ExternalLink size={14} /> {tabExtText}
                          </a>
                        )}
                      </div>
                    </div>

                    {currentTab?.scopeBadge && (
                      <div className="tab-scope-strip">{currentTab.scopeBadge}</div>
                    )}

                    {currentTab?.kind === 'document-preview' ? (
                      <div className="doc-preview-stage">
                        {currentTab.previewImage && (
                          <div className="doc-preview-img-wrap">
                            <img
                              src={currentTab.previewImage}
                              alt={currentTab.toolbarTitle}
                              className="doc-preview-img"
                            />
                          </div>
                        )}
                        <div className="doc-preview-footer">
                          <div className="doc-preview-caption">{currentTab.previewCaption}</div>
                          <div className="doc-preview-actions">
                            <a
                              href={currentTab.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="doc-btn primary"
                            >
                              <ExternalLink size={15} /> {tabExtText}
                            </a>
                            <a
                              href={currentTab.url}
                              download={currentTab.downloadFileName || true}
                              className="doc-btn secondary"
                            >
                              <Download size={15} /> 下載 PDF
                            </a>
                          </div>
                        </div>
                      </div>
                    ) : currentTab?.kind === 'external-card' ? (
                      <div className="gas-architecture-stage">
                        <div className="gas-arch-badge">Google Apps Script 雲端課程系統</div>
                        <h3>{currentTab.cardHeadline || currentTab.label}</h3>
                        <p>{currentTab.cardSummary}</p>
                        {currentTab.flowSteps && (
                          <div className="gas-flow-row">
                            {currentTab.flowSteps.map((step, sIdx) => (
                              <React.Fragment key={step.title}>
                                <div className={`gas-flow-node ${sIdx === 1 ? 'active' : ''}`}>
                                  <span>{step.emoji}</span>
                                  <strong>{step.title}</strong>
                                  <small>{step.subtitle}</small>
                                </div>
                                {sIdx < currentTab.flowSteps!.length - 1 && (
                                  <div className="gas-flow-arrow">➜</div>
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        )}
                        {tabExtUrl && (
                          <a
                            href={tabExtUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="stage-primary-cta"
                          >
                            <ExternalLink size={16} /> {tabExtText}
                          </a>
                        )}
                      </div>
                    ) : (
                      <iframe
                        key={`embed-${work.id}-${activeEmbedTab}-${iframeKey}`}
                        src={frameSrc}
                        title={barTitle}
                        className="embed-iframe"
                        allow="camera; microphone; accelerometer; gyroscope; xr-spatial-tracking; fullscreen"
                        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
                      />
                    )}
                  </div>
                </div>
              );
            })()}

            {work.type === 'gas-app' && !work.embedTabs?.length && (
              <div className="embed-stage">
                {work.allowEmbed && work.embedUrl ? (
                  <>
                    <div className="embed-toolbar">
                      <div className="embed-status">
                        <Wrench size={15} />
                        <span>GAS Web App 內嵌互動體驗（ALLOWALL 模式）</span>
                      </div>
                      <div className="embed-toolbar-btns">
                        <button onClick={() => setIframeKey((k) => k + 1)}>
                          <RotateCcw size={14} /> 重新整理
                        </button>
                        {work.externalUrl && (
                          <a href={work.externalUrl} target="_blank" rel="noopener noreferrer">
                            <ExternalLink size={14} /> 新分頁開啟
                          </a>
                        )}
                      </div>
                    </div>
                    <iframe
                      key={iframeKey}
                      src={work.embedUrl}
                      title={work.title}
                      className="embed-iframe"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    />
                  </>
                ) : (
                  <div className="gas-architecture-stage">
                    <div className="gas-arch-badge">⚙️ Google Apps Script 自動化架構</div>
                    <h3>雲端自動化執行流程</h3>
                    <p>
                      部分需要 Google 帳號驗證或背景排程觸發的 GAS 作品不適合直接嵌入，改以清晰的流程展示卡與外連按鈕呈現！
                    </p>
                    <div className="gas-flow-row">
                      <div className="gas-flow-node">
                        <span>📝</span>
                        <strong>輸入觸發</strong>
                        <small>Google 表單 / 試算表</small>
                      </div>
                      <div className="gas-flow-arrow">➜</div>
                      <div className="gas-flow-node active">
                        <span>⚡</span>
                        <strong>Apps Script</strong>
                        <small>自動分類・運算處理</small>
                      </div>
                      <div className="gas-flow-arrow">➜</div>
                      <div className="gas-flow-node">
                        <span>📬</span>
                        <strong>雲端輸出</strong>
                        <small>歸檔報表 / 寄送提醒</small>
                      </div>
                    </div>
                    {work.externalUrl && (
                      <a
                        href={work.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="stage-primary-cta"
                      >
                        <ExternalLink size={16} /> 前往開啟 GAS 網頁應用程式
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            {work.type === 'kodu-game' && (
              <div className="kodu-stage">
                {/* 4-Mode Interactive Exhibition Tab Bar */}
                {(work.gallery?.length || work.playable3dId || work.playable2dUrl) && (
                  <div className="kodu-tab-bar" role="tablist">
                    <button
                      className={`kodu-tab-btn ${koduTab === 'trailer' ? 'active' : ''}`}
                      onClick={() => setKoduTab('trailer')}
                    >
                      <Film size={14} /> 宣傳片
                    </button>
                    {work.gallery && work.gallery.length > 0 && (
                      <button
                        className={`kodu-tab-btn ${koduTab === 'gallery' ? 'active' : ''}`}
                        onClick={() => setKoduTab('gallery')}
                      >
                        <Images size={14} /> 實機劇照 ({work.gallery.length})
                      </button>
                    )}
                    {work.playable3dId && (
                      <button
                        className={`kodu-tab-btn highlight ${koduTab === 'play3d' ? 'active' : ''}`}
                        onClick={() => setKoduTab('play3d')}
                      >
                        <Box size={14} /> 3D 網頁試玩版
                      </button>
                    )}
                    {work.playable2dUrl && (
                      <button
                        className={`kodu-tab-btn ${koduTab === 'play2d' ? 'active' : ''}`}
                        onClick={() => setKoduTab('play2d')}
                      >
                        <Gamepad2 size={14} /> 2D 網頁試玩版
                      </button>
                    )}
                  </div>
                )}

                {koduTab === 'trailer' && (
                  <>
                    <div className="kodu-trailer-card" ref={trailerBoxRef}>
                      <div className="embed-toolbar">
                        <div className="embed-status">
                          <Film size={15} />
                          <span>Kodu Game Lab 遊戲宣傳片</span>
                        </div>
                        <div className="embed-toolbar-btns">
                          <button
                            onClick={() => toggleElementFullscreen(trailerBoxRef.current)}
                            title="全螢幕播放"
                          >
                            <Maximize2 size={14} /> 全螢幕
                          </button>
                        </div>
                      </div>
                      <div className="kodu-media-box">
                        {work.videoUrl ? (
                          work.videoUrl.includes('youtube.com') || work.videoUrl.includes('youtu.be') ? (
                            <iframe
                              src={work.videoUrl}
                              title={work.title}
                              className="embed-iframe"
                              allowFullScreen
                            />
                          ) : (
                            <video
                              src={work.videoUrl}
                              poster={work.gallery?.[0]?.url}
                              controls
                              controlsList="noplaybackrate"
                              playsInline
                              preload="metadata"
                              className="kodu-video"
                            />
                          )
                        ) : (
                          <KoduAnimatedPreview work={work} />
                        )}
                      </div>
                    </div>

                    {work.koduRules && work.koduRules.length > 0 && (
                      <div className="kodu-rules-panel">
                        <div className="kodu-rules-title">
                          <Play size={14} /> Kodu 視覺化程式設計（WHEN / DO 邏輯）
                        </div>
                        <div className="kodu-rules-grid">
                          {work.koduRules.map((rule, i) => (
                            <div key={i} className="kodu-rule-row">
                              <span className="kodu-rule-badge">{rule.badge}</span>
                              <span className="kodu-when">{rule.when}</span>
                              <span className="kodu-arrow">→</span>
                              <span className="kodu-do">{rule.doAction}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {koduTab === 'gallery' && work.gallery && work.gallery.length > 0 && (
                  <div className="kodu-gallery-view" ref={galleryBoxRef}>
                    <div className="embed-toolbar gallery-toolbar">
                      <div className="embed-status">
                        <Images size={15} />
                        <span>Kodu Game Lab 實機劇照（{galleryIdx + 1} / {work.gallery.length}）</span>
                      </div>
                      <div className="embed-toolbar-btns">
                        <button
                          onClick={() => toggleElementFullscreen(galleryBoxRef.current)}
                          title="全螢幕瀏覽劇照"
                        >
                          <Maximize2 size={14} /> 全螢幕
                        </button>
                      </div>
                    </div>
                    <div className="kodu-gallery-hero">
                      <img
                        src={work.gallery[galleryIdx].url}
                        alt={work.gallery[galleryIdx].caption}
                        className="kodu-gallery-img"
                      />
                      <button
                        className="gallery-nav prev"
                        onClick={() =>
                          setGalleryIdx((i) => (i - 1 + work.gallery!.length) % work.gallery!.length)
                        }
                        aria-label="上一張劇照"
                      >
                        <ChevronLeft size={20} />
                      </button>
                      <button
                        className="gallery-nav next"
                        onClick={() => setGalleryIdx((i) => (i + 1) % work.gallery!.length)}
                        aria-label="下一張劇照"
                      >
                        <ChevronRight size={20} />
                      </button>
                      <div className="gallery-caption-bar">
                        <span className="gallery-counter">
                          {galleryIdx + 1} / {work.gallery.length}
                        </span>
                        <span>{work.gallery[galleryIdx].caption}</span>
                      </div>
                    </div>

                    <div className="kodu-gallery-thumbs">
                      {work.gallery.map((photo, idx) => (
                        <button
                          key={photo.url}
                          className={`gallery-thumb ${idx === galleryIdx ? 'active' : ''}`}
                          onClick={() => setGalleryIdx(idx)}
                        >
                          <img src={photo.url} alt={photo.caption} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {koduTab === 'play3d' && work.playable3dId === 'jenny-world-3d' && (
                  <JennyWorld3DGame />
                )}

                {koduTab === 'play2d' && work.playable2dUrl && (
                  <div className="embed-stage kodu-embed-stage" ref={play2dBoxRef}>
                    <div className="embed-toolbar">
                      <div className="embed-status">
                        <Gamepad2 size={15} />
                        <span>Kodu Game Lab 2D 網頁試玩版</span>
                      </div>
                      <div className="embed-toolbar-btns">
                        <button onClick={() => setIframeKey((k) => k + 1)} title="重新開始">
                          <RotateCcw size={14} /> 重開
                        </button>
                        <button
                          onClick={() => toggleElementFullscreen(play2dBoxRef.current)}
                          title="全螢幕"
                        >
                          <Maximize2 size={14} /> 全螢幕
                        </button>
                      </div>
                    </div>
                    <iframe
                      key={`kodu2d-${iframeKey}`}
                      src={work.playable2dUrl}
                      title="Kodu Game Lab 2D 網頁試玩版"
                      className="embed-iframe"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    />
                  </div>
                )}
              </div>
            )}

            {work.type === 'google-sites' && !work.embedTabs?.length && (
              <div className="sites-stage">
                {/* Sleek Mock Browser Frame */}
                <div className="browser-chrome">
                  <div className="browser-dots">
                    <span className="dot red" />
                    <span className="dot yellow" />
                    <span className="dot green" />
                  </div>
                  <div className="browser-url">
                    <Globe size={13} />
                    <span>
                      {work.sitePages?.[activeSitePage]?.path ||
                        work.externalUrl ||
                        'sites.google.com/view/my-site'}
                    </span>
                  </div>
                  {work.externalUrl && (
                    <a
                      href={work.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="browser-open-link"
                    >
                      前往網站 <ExternalLink size={12} />
                    </a>
                  )}
                </div>

                {/* Page Switcher Tabs */}
                {work.sitePages && work.sitePages.length > 0 && (
                  <>
                    <div className="sites-tabs">
                      {work.sitePages.map((pg, idx) => (
                        <button
                          key={pg.title}
                          className={`sites-tab ${idx === activeSitePage ? 'active' : ''}`}
                          onClick={() => setActiveSitePage(idx)}
                        >
                          {pg.title}
                        </button>
                      ))}
                    </div>

                    <div className="sites-preview-canvas">
                      {work.sitePages[activeSitePage].imageUrl ? (
                        <img
                          src={work.sitePages[activeSitePage].imageUrl}
                          alt={work.sitePages[activeSitePage].title}
                          className="sites-screenshot"
                        />
                      ) : (
                        <div className="sites-mock-page">
                          <div
                            className="sites-mock-hero"
                            style={{
                              background: `linear-gradient(135deg, ${work.sitePages[activeSitePage].accent}, #1e293b)`,
                            }}
                          >
                            <div className="sites-mock-chip">Google Sites 頁面預覽</div>
                            <h4>{work.sitePages[activeSitePage].title}</h4>
                            <p>{work.sitePages[activeSitePage].summary}</p>
                          </div>
                          <div className="sites-mock-blocks">
                            {work.sitePages[activeSitePage].blocks.map((blk, bi) => (
                              <div key={bi} className="sites-mock-block">
                                <div className="sites-block-num">0{bi + 1}</div>
                                <div>{blk}</div>
                              </div>
                            ))}
                          </div>
                          <div className="sites-tip">
                            💡 提示：在 <code>src/data/islands.ts</code> 填入 <code>imageUrl</code> 即可顯示真實網站截圖！
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Side Details Panel */}
          <aside className="modal-sidebar">
            <div className="sidebar-section">
              <h2 className="sidebar-heading">作品介紹 · {work.year}</h2>
              <p className="sidebar-desc">{work.description}</p>
            </div>

            <div className="sidebar-section">
              <h2 className="sidebar-heading">創作亮點</h2>
              <ul className="sidebar-highlights">
                {work.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>

            {work.controlsHint && work.controlsHint.length > 0 && (
              <div className="sidebar-section">
                <h2 className="sidebar-heading">操作／特色</h2>
                <div className="sidebar-chips">
                  {work.controlsHint.map((hint, i) => (
                    <span key={i} className="control-chip">
                      {hint}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="sidebar-section">
              <h2 className="sidebar-heading">標籤</h2>
              <div className="sidebar-tags">
                {work.tags.map((tag) => (
                  <span key={tag} className="tag-pill">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {work.type === 'kodu-game' && (
              <div className="sidebar-download-box">
                <div className="download-warning-title">
                  ⚠️ 需安裝 Windows 版 Kodu Game Lab 才能開啟
                </div>
                <div className="download-note">
                  <code>.Kodu2</code> 為專用專案檔，玩家電腦必須先安裝 Kodu Game Lab，下載後雙擊檔案即可載入遊玩。
                </div>
                {work.downloadUrl ? (
                  <a href={work.downloadUrl} download className="download-btn">
                    <Download size={15} /> {work.downloadLabel || '下載 .Kodu2 專案檔'}
                  </a>
                ) : (
                  <button
                    className="download-btn demo"
                    onClick={() =>
                      alert(
                        '這是示範作品！之後把你的 .Kodu2 檔案放進 public/downloads/ 並在 src/data/islands.ts 填入 downloadUrl 即可提供訪客下載。'
                      )
                    }
                  >
                    <Download size={15} /> {work.downloadLabel || '下載 .Kodu2 專案檔'}
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>

        {/* Bottom Filmstrip Switcher (inspired by screenshot #3!) */}
        <div className="modal-filmstrip">
          <button className="filmstrip-arrow" onClick={handlePrev} aria-label="上一個作品">
            <ChevronLeft size={18} />
          </button>
          <div className="filmstrip-list">
            {works.map((w, idx) => {
              const m = WORK_TYPE_META[w.type];
              return (
                <button
                  key={w.id}
                  ref={(el) => {
                    filmstripRefs.current[idx] = el;
                  }}
                  className={`filmstrip-item ${idx === selectedIndex ? 'active' : ''}`}
                  onClick={() => onSelectWork(idx)}
                >
                  <span
                    className="filmstrip-badge"
                    style={{ backgroundColor: w.accentColor }}
                  >
                    {w.code}
                  </span>
                  <span className="filmstrip-emoji">{m.emoji}</span>
                  <span className="filmstrip-title">{w.title}</span>
                </button>
              );
            })}
          </div>
          <button className="filmstrip-arrow" onClick={handleNext} aria-label="下一個作品">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};
