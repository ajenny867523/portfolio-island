import React, { useState } from 'react';
import { Compass, Footprints, Sparkles, X } from 'lucide-react';
import { IslandWork, IslandWorkType, WORK_TYPE_META } from '../types/island';

interface DirectoryDrawerProps {
  open: boolean;
  works: IslandWork[];
  activeIndex: number;
  onClose: () => void;
  onWalkTo: (index: number) => void;
  onOpenWork: (index: number) => void;
}

const FILTER_OPTIONS: { key: 'all' | IslandWorkType; label: string }[] = [
  { key: 'all', label: '全部小島' },
  { key: 'gemini-game', label: '🎮 Gemini 遊戲' },
  { key: 'kodu-game', label: '🤖 Kodu 遊戲' },
  { key: 'gas-app', label: '⚙️ GAS 作品' },
  { key: 'google-sites', label: '🌐 Google Sites' },
];

export const DirectoryDrawer: React.FC<DirectoryDrawerProps> = ({
  open,
  works,
  activeIndex,
  onClose,
  onWalkTo,
  onOpenWork,
}) => {
  const [filter, setFilter] = useState<'all' | IslandWorkType>('all');

  if (!open) return null;

  const filtered = works
    .map((work, index) => ({ work, index }))
    .filter(({ work }) => filter === 'all' || work.type === filter);

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="directory-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div className="drawer-title">
            <Compass size={18} />
            <span>群島作品目錄</span>
          </div>
          <button className="drawer-close" onClick={onClose} aria-label="關閉目錄">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-filters">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              className={`filter-pill ${filter === opt.key ? 'active' : ''}`}
              onClick={() => setFilter(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="drawer-list">
          {filtered.map(({ work, index }) => {
            const meta = WORK_TYPE_META[work.type];
            const isHere = index === activeIndex;
            return (
              <div
                key={work.id}
                className={`drawer-card ${isHere ? 'is-current' : ''}`}
              >
                <div className="drawer-card-top">
                  <span
                    className="drawer-code"
                    style={{ backgroundColor: work.accentColor }}
                  >
                    {work.code}
                  </span>
                  <span
                    className="drawer-type"
                    style={{ color: meta.color, backgroundColor: meta.bg }}
                  >
                    {meta.emoji} {meta.shortLabel}
                  </span>
                  {isHere && <span className="here-pill">目前所在</span>}
                </div>
                <h4>{work.title}</h4>
                <p>{work.subtitle}</p>
                <div className="drawer-card-actions">
                  <button
                    className="drawer-btn walk"
                    onClick={() => {
                      onClose();
                      onWalkTo(index);
                    }}
                  >
                    <Footprints size={14} /> 過橋拜訪
                  </button>
                  <button
                    className="drawer-btn open"
                    onClick={() => {
                      onClose();
                      onOpenWork(index);
                    }}
                  >
                    <Sparkles size={14} /> 立即開啟
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
