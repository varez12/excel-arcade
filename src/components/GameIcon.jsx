import {
  Search,
  TrainFront,
  Crosshair,
  Map,
  Disc3,
  BarChart3,
  Wallet,
  Puzzle,
  Store,
  Trophy,
  Sparkles,
} from 'lucide-react';

const ICON_MAP = {
  detektif: Search,
  kereta: TrainFront,
  match: Crosshair,
  index: Map,
  choose: Disc3,
  sensus: BarChart3,
  rekap: Wallet,
  puzzle: Puzzle,
  kasir: Store,
  quiz: Trophy,
};

const ART_IDS = new Set(Object.keys(ICON_MAP));

export default function GameIcon({
  id,
  variant = 'art',
  size = 26,
  strokeWidth = 2.2,
  className = '',
}) {
  if (variant === 'art' && ART_IDS.has(id)) {
    return (
      <img
        src={`./icons/${id}.jpg`}
        alt=""
        width={256}
        height={256}
        decoding="async"
        draggable={false}
        className={`game-art-icon ${className}`.trim()}
        aria-hidden="true"
      />
    );
  }
  const Icon = ICON_MAP[id] || Sparkles;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}
