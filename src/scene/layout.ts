import { IslandWork } from '../types/island';

export interface IslandNode {
  index: number;
  work: IslandWork;
  x: number;
  z: number;
  radius: number;
  walkRadius: number;
  isHub: boolean;
  /** Default point on the island where the character stands comfortably in front of the landmark */
  arrivalX: number;
  arrivalZ: number;
  /** Angle the landmark faces (radians around Y) */
  facingAngle: number;
}

export interface BridgeLink {
  index: number;
  fromIndex: number;
  toIndex: number;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  length: number;
  angle: number;
  archHeight: number;
  width: number;
}

export interface Waypoint {
  x: number;
  y: number;
  z: number;
  islandIndex: number | null;
}

export interface ArchipelagoLayout {
  nodes: IslandNode[];
  bridges: BridgeLink[];
  adjacency: Map<number, { neighbor: number; bridgeIndex: number }[]>;
  ringRadius: number;
}

export const ISLAND_TOP_Y = 0.72;

/**
 * Automatically computes a balanced hexagonal archipelago layout:
 * - Index 0 is placed at the center (Hub).
 * - Remaining works are arranged in a neat ring around the center.
 * - Curved bridges connect all outer islands in a loop + link the center hub to the ring.
 */
export function buildArchipelagoLayout(works: IslandWork[]): ArchipelagoLayout {
  const nodes: IslandNode[] = [];
  const bridges: BridgeLink[] = [];
  const adjacency = new Map<number, { neighbor: number; bridgeIndex: number }[]>();

  if (works.length === 0) {
    return { nodes, bridges, adjacency, ringRadius: 15 };
  }

  const outerCount = Math.max(0, works.length - 1);
  const hubRadius = 5.1;
  const outerRadius = outerCount > 8 ? 4.0 : 4.55;
  const ringRadius = Math.max(15.2, (outerCount * (outerRadius * 2 + 5.2)) / (2 * Math.PI));

  // Center Hub (index 0)
  nodes.push({
    index: 0,
    work: works[0],
    x: 0,
    z: 0,
    radius: hubRadius,
    walkRadius: hubRadius - 0.55,
    isHub: true,
    arrivalX: 0,
    arrivalZ: 1.9,
    facingAngle: 0,
  });
  adjacency.set(0, []);

  // Outer ring islands (index 1..N-1)
  // Start at top (-90 deg) and go clockwise so 01 is top-front or top, matching classic archipelago maps.
  // Actually starting at front-left/bottom-front makes 01 super prominent; let's start at top (-PI/2) clockwise like a clock!
  for (let i = 1; i < works.length; i++) {
    const outerIdx = i - 1;
    const angle = -Math.PI / 2 + (outerIdx / outerCount) * Math.PI * 2;
    const x = Math.cos(angle) * ringRadius;
    const z = Math.sin(angle) * ringRadius;

    // Place arrival point slightly toward center of archipelago so landmarks sit cleanly on the outer half
    const toCenterX = -Math.cos(angle);
    const toCenterZ = -Math.sin(angle);
    const arrivalX = x + toCenterX * 1.35;
    const arrivalZ = z + toCenterZ * 1.35;

    nodes.push({
      index: i,
      work: works[i],
      x,
      z,
      radius: outerRadius,
      walkRadius: outerRadius - 0.5,
      isHub: false,
      arrivalX,
      arrivalZ,
      facingAngle: Math.atan2(toCenterX, toCenterZ),
    });
    adjacency.set(i, []);
  }

  const addBridge = (aIdx: number, bIdx: number) => {
    const a = nodes[aIdx];
    const b = nodes[bIdx];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return;

    const ux = dx / dist;
    const uz = dz / dist;

    // Anchor slightly inside each hex edge so the bridge planks sit firmly on the island rim
    const startOffset = a.radius * 0.84;
    const endOffset = b.radius * 0.84;

    const startX = a.x + ux * startOffset;
    const startZ = a.z + uz * startOffset;
    const endX = b.x - ux * endOffset;
    const endZ = b.z - uz * endOffset;
    const length = Math.hypot(endX - startX, endZ - startZ);

    const bridgeIndex = bridges.length;
    bridges.push({
      index: bridgeIndex,
      fromIndex: aIdx,
      toIndex: bIdx,
      startX,
      startZ,
      endX,
      endZ,
      length,
      angle: Math.atan2(endX - startX, endZ - startZ),
      archHeight: Math.min(2.15, Math.max(1.25, length * 0.19)),
      width: 2.05,
    });

    adjacency.get(aIdx)!.push({ neighbor: bIdx, bridgeIndex });
    adjacency.get(bIdx)!.push({ neighbor: aIdx, bridgeIndex });
  };

  // Ring bridges connecting outer islands in a loop
  if (outerCount >= 2) {
    for (let i = 0; i < outerCount; i++) {
      const aIdx = 1 + i;
      const bIdx = 1 + ((i + 1) % outerCount);
      if (outerCount === 2 && i === 1) break;
      addBridge(aIdx, bIdx);
    }
  }

  // Connect central Hub (0) to opposite outer islands (front & back) for natural walking
  if (outerCount >= 1) {
    addBridge(0, 1);
  }
  if (outerCount >= 4) {
    const oppositeIdx = 1 + Math.floor(outerCount / 2);
    addBridge(0, oppositeIdx);
  } else if (outerCount >= 2) {
    addBridge(0, 2);
  }

  return { nodes, bridges, adjacency, ringRadius };
}

/**
 * Evaluates parabolic arch Y offset along a bridge for t in [0, 1].
 */
export function getBridgeY(t: number, archHeight: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return ISLAND_TOP_Y + 4 * archHeight * clamped * (1 - clamped);
}

/**
 * Exact point-in-regular-hexagon test (flat/pointy oriented matching Three.js CylinderGeometry(r, r, h, 6)).
 * Three.js CylinderGeometry(r, r, h, 6) places vertices at angles:
 * theta = k * PI/3 (with sin(theta) for X, cos(theta) for Z).
 */
export function isPointInHex(px: number, pz: number, cx: number, cz: number, radius: number): boolean {
  const dx = Math.abs(px - cx);
  const dz = Math.abs(pz - cz);
  const apothem = radius * (Math.sqrt(3) / 2);
  if (dx > apothem || dz > radius) return false;
  // Exact edge check for hexagon with vertices along +/- Z
  return dz * 0.5 + dx * (Math.sqrt(3) / 2) <= apothem;
}

export interface WalkableSample {
  walkable: boolean;
  y: number;
  islandIndex: number | null;
  bridgeIndex: number | null;
}

/**
 * Checks if a world coordinate (x, z) lies on any walkable island or bridge,
 * and returns the exact ground elevation y (including parabolic bridge arches).
 */
export function sampleWalkableSurface(
  layout: ArchipelagoLayout,
  x: number,
  z: number
): WalkableSample {
  // Check bridges first when in the middle of a span so transitions onto arches feel seamless
  let bestBridge: { y: number; bridgeIndex: number; t: number } | null = null;
  for (const b of layout.bridges) {
    const vx = b.endX - b.startX;
    const vz = b.endZ - b.startZ;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 0.001) continue;
    const len = Math.sqrt(lenSq);

    const px = x - b.startX;
    const pz = z - b.startZ;
    const proj = (px * vx + pz * vz) / lenSq;
    // Allow small overlap margin at both ends to connect seamlessly to island decks
    if (proj >= -0.08 && proj <= 1.08) {
      const perpDist = Math.abs(px * vz - pz * vx) / len;
      if (perpDist <= b.width * 0.44) {
        const y = getBridgeY(proj, b.archHeight);
        if (!bestBridge || y > bestBridge.y) {
          bestBridge = { y, bridgeIndex: b.index, t: proj };
        }
      }
    }
  }

  for (const node of layout.nodes) {
    if (isPointInHex(x, z, node.x, node.z, node.walkRadius)) {
      if (bestBridge && bestBridge.t > 0.02 && bestBridge.t < 0.98) {
        return {
          walkable: true,
          y: Math.max(ISLAND_TOP_Y, bestBridge.y),
          islandIndex: node.index,
          bridgeIndex: bestBridge.bridgeIndex,
        };
      }
      return {
        walkable: true,
        y: ISLAND_TOP_Y,
        islandIndex: node.index,
        bridgeIndex: null,
      };
    }
  }

  if (bestBridge) {
    return {
      walkable: true,
      y: bestBridge.y,
      islandIndex: null,
      bridgeIndex: bestBridge.bridgeIndex,
    };
  }

  return { walkable: false, y: ISLAND_TOP_Y, islandIndex: null, bridgeIndex: null };
}

/**
 * Finds the nearest island index to any (x, z) world coordinate.
 */
export function findNearestIslandIndex(layout: ArchipelagoLayout, x: number, z: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (const node of layout.nodes) {
    const d = Math.hypot(x - node.x, z - node.z);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = node.index;
    }
  }
  return bestIdx;
}

/**
 * Computes a smooth 3D waypoint path from current position to a target island
 * using BFS over the island-bridge graph.
 */
export function computePathToIsland(
  layout: ArchipelagoLayout,
  currentX: number,
  currentZ: number,
  targetIslandIndex: number
): Waypoint[] {
  const startIslandIndex = findNearestIslandIndex(layout, currentX, currentZ);
  const targetNode = layout.nodes[targetIslandIndex];
  if (!targetNode) return [];

  if (startIslandIndex === targetIslandIndex) {
    return [
      {
        x: targetNode.arrivalX,
        y: ISLAND_TOP_Y,
        z: targetNode.arrivalZ,
        islandIndex: targetIslandIndex,
      },
    ];
  }

  // BFS shortest path on island graph
  const queue: number[] = [startIslandIndex];
  const visited = new Set<number>([startIslandIndex]);
  const parent = new Map<number, { prev: number; bridgeIndex: number }>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === targetIslandIndex) break;
    const neighbors = layout.adjacency.get(curr) || [];
    for (const edge of neighbors) {
      if (!visited.has(edge.neighbor)) {
        visited.add(edge.neighbor);
        parent.set(edge.neighbor, { prev: curr, bridgeIndex: edge.bridgeIndex });
        queue.push(edge.neighbor);
      }
    }
  }

  if (!visited.has(targetIslandIndex)) {
    return [
      {
        x: targetNode.arrivalX,
        y: ISLAND_TOP_Y,
        z: targetNode.arrivalZ,
        islandIndex: targetIslandIndex,
      },
    ];
  }

  // Reconstruct island hops
  const hops: { from: number; to: number; bridgeIndex: number }[] = [];
  let cursor = targetIslandIndex;
  while (cursor !== startIslandIndex) {
    const info = parent.get(cursor)!;
    hops.unshift({ from: info.prev, to: cursor, bridgeIndex: info.bridgeIndex });
    cursor = info.prev;
  }

  const waypoints: Waypoint[] = [];
  const bridgeSubdivisions = 10;

  for (let h = 0; h < hops.length; h++) {
    const hop = hops[h];
    const bridge = layout.bridges[hop.bridgeIndex];
    const forward = bridge.fromIndex === hop.from;

    const sx = forward ? bridge.startX : bridge.endX;
    const sz = forward ? bridge.startZ : bridge.endZ;
    const ex = forward ? bridge.endX : bridge.startX;
    const ez = forward ? bridge.endZ : bridge.startZ;

    // Approach bridge entrance cleanly across island surface
    const fromNode = layout.nodes[hop.from];
    if (h > 0) {
      // Gently pass near island walkway edge rather than through the landmark center
      waypoints.push({
        x: fromNode.arrivalX * 0.45 + sx * 0.55,
        y: ISLAND_TOP_Y,
        z: fromNode.arrivalZ * 0.45 + sz * 0.55,
        islandIndex: hop.from,
      });
    }

    // Sample points along the arched bridge
    for (let s = 0; s <= bridgeSubdivisions; s++) {
      const t = s / bridgeSubdivisions;
      waypoints.push({
        x: sx + (ex - sx) * t,
        y: getBridgeY(t, bridge.archHeight),
        z: sz + (ez - sz) * t,
        islandIndex: s === 0 ? hop.from : s === bridgeSubdivisions ? hop.to : null,
      });
    }
  }

  // Final cozy arrival spot on the target island
  waypoints.push({
    x: targetNode.arrivalX,
    y: ISLAND_TOP_Y,
    z: targetNode.arrivalZ,
    islandIndex: targetIslandIndex,
  });

  return waypoints;
}
