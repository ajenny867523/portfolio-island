import { IslandWork } from '../types/island';

export interface CircleObstacle {
  x: number;
  z: number;
  radius: number;
  islandIndex: number;
}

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
  /** World positions of the guide NPC and streetlamp (kept clear of bridges & walkways!) */
  npcX: number;
  npcZ: number;
  npcFacing: number;
  lampX: number;
  lampZ: number;
  /** Connected bridge anchor positions on this island so trees never block bridge entrances */
  bridgeAnchors: { x: number; z: number }[];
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
  obstacles: CircleObstacle[];
  ringRadius: number;
}

export const ISLAND_TOP_Y = 0.72;
export const PLAYER_COLLISION_RADIUS = 0.48;

/** Helper to transform a local (lx, lz) point on an island rotated by facingAngle into world (x, z). */
function islandLocalToWorld(
  cx: number,
  cz: number,
  facingAngle: number,
  lx: number,
  lz: number
): { x: number; z: number } {
  const cos = Math.cos(facingAngle);
  const sin = Math.sin(facingAngle);
  return {
    x: cx + lx * cos + lz * sin,
    z: cz - lx * sin + lz * cos,
  };
}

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
  const obstacles: CircleObstacle[] = [];

  if (works.length === 0) {
    return { nodes, bridges, adjacency, obstacles, ringRadius: 15 };
  }

  const outerCount = Math.max(0, works.length - 1);
  const hubRadius = 5.1;
  const outerRadius = outerCount > 8 ? 4.0 : 4.55;
  const ringRadius = Math.max(15.2, (outerCount * (outerRadius * 2 + 5.2)) / (2 * Math.PI));

  // Center Hub (index 0) — two pavilions frame a wide central boulevard straight to the North bridge!
  const hubNpc = islandLocalToWorld(0, 0, 0, -2.85, 0.45);
  const hubLamp = islandLocalToWorld(0, 0, 0, 2.95, 0.55);
  nodes.push({
    index: 0,
    work: works[0],
    x: 0,
    z: 0,
    radius: hubRadius,
    walkRadius: hubRadius - 0.78,
    isHub: true,
    arrivalX: 0,
    arrivalZ: 1.85,
    facingAngle: 0,
    npcX: hubNpc.x,
    npcZ: hubNpc.z,
    npcFacing: 0.72,
    lampX: hubLamp.x,
    lampZ: hubLamp.z,
    bridgeAnchors: [],
  });
  adjacency.set(0, []);

  // Hub major obstacle colliders (slightly forgiving radii for silky circular sliding!)
  obstacles.push(
    { x: -2.15, z: -0.85, radius: 0.85, islandIndex: 0 }, // Left red pavilion
    { x: 2.15, z: -0.85, radius: 0.85, islandIndex: 0 }, // Right teal pavilion
    { x: -2.35, z: 1.65, radius: 0.42, islandIndex: 0 }, // Crystal pillar pedestal
    { x: hubNpc.x, z: hubNpc.z, radius: 0.42, islandIndex: 0 }, // Hub guide NPC
    { x: hubLamp.x, z: hubLamp.z, radius: 0.28, islandIndex: 0 } // Hub streetlamp
  );

  // Outer ring islands (index 1..N-1)
  for (let i = 1; i < works.length; i++) {
    const outerIdx = i - 1;
    const angle = -Math.PI / 2 + (outerIdx / outerCount) * Math.PI * 2;
    const x = Math.cos(angle) * ringRadius;
    const z = Math.sin(angle) * ringRadius;

    // Place arrival point slightly toward center of archipelago so landmarks sit cleanly on the outer half
    const toCenterX = -Math.cos(angle);
    const toCenterZ = -Math.sin(angle);
    const facingAngle = Math.atan2(toCenterX, toCenterZ);
    const arrivalX = x + toCenterX * 1.55;
    const arrivalZ = z + toCenterZ * 1.55;

    // Place NPC & Streetlamp on the bridge-free side flanks beside the landmark!
    const npcWorld = islandLocalToWorld(x, z, facingAngle, -2.42, -0.45);
    const lampWorld = islandLocalToWorld(x, z, facingAngle, 2.78, -0.5);
    const landmarkWorld = islandLocalToWorld(x, z, facingAngle, 0, -1.0);

    nodes.push({
      index: i,
      work: works[i],
      x,
      z,
      radius: outerRadius,
      walkRadius: outerRadius - 0.74,
      isHub: false,
      arrivalX,
      arrivalZ,
      facingAngle,
      npcX: npcWorld.x,
      npcZ: npcWorld.z,
      npcFacing: facingAngle + 0.55,
      lampX: lampWorld.x,
      lampZ: lampWorld.z,
      bridgeAnchors: [],
    });
    adjacency.set(i, []);

    const landmarkRadius = works[i].landmark === 'kodu' || works[i].landmark === 'music' ? 1.2 : 1.1;
    obstacles.push(
      { x: landmarkWorld.x, z: landmarkWorld.z, radius: landmarkRadius, islandIndex: i },
      { x: npcWorld.x, z: npcWorld.z, radius: 0.42, islandIndex: i },
      { x: lampWorld.x, z: lampWorld.z, radius: 0.28, islandIndex: i }
    );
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

    // Anchor cleanly inside the hex flat apothem (0.866 * R) so bridge planks sit flush with the grass rim
    const startOffset = a.radius * 0.85;
    const endOffset = b.radius * 0.85;

    const startX = a.x + ux * startOffset;
    const startZ = a.z + uz * startOffset;
    const endX = b.x - ux * endOffset;
    const endZ = b.z - uz * endOffset;
    const length = Math.hypot(endX - startX, endZ - startZ);

    a.bridgeAnchors.push({ x: startX, z: startZ });
    b.bridgeAnchors.push({ x: endX, z: endZ });

    const bridgeWidth = 2.35;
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
      width: bridgeWidth,
    });

    // Add gentle entrance railing-post colliders on both sides of each bridge entrance
    // so approaching slightly off-center funnels Pochacco cleanly onto the planks instead of clipping railings!
    const px = -uz;
    const pz = ux;
    const postHalfW = bridgeWidth * 0.47;
    for (const side of [-1, 1]) {
      obstacles.push(
        {
          x: startX + px * postHalfW * side,
          z: startZ + pz * postHalfW * side,
          radius: 0.11,
          islandIndex: aIdx,
        },
        {
          x: endX + px * postHalfW * side,
          z: endZ + pz * postHalfW * side,
          radius: 0.11,
          islandIndex: bIdx,
        }
      );
    }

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

  return { nodes, bridges, adjacency, obstacles, ringRadius };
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
  // Exact edge check for hexagon with vertices along +/- Z:
  // edge from (0, R) to (R*sqrt(3)/2, R/2) has outward normal (1/2, sqrt(3)/2)
  return dx * 0.5 + dz * (Math.sqrt(3) / 2) <= apothem;
}

const HEX_NORMALS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0.5, Math.sqrt(3) / 2],
  [-0.5, Math.sqrt(3) / 2],
  [0.5, -Math.sqrt(3) / 2],
  [-0.5, -Math.sqrt(3) / 2],
];

/**
 * Orthogonally clamps (px, pz) inside a pointy-Z regular hexagon so walking diagonally
 * against any of the 6 slanted island rims slides smoothly along the edge with zero staircase jitter!
 */
function clampPointToHex(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  radius: number
): { x: number; z: number } {
  let lx = px - cx;
  let lz = pz - cz;
  const apothem = radius * (Math.sqrt(3) / 2) - 0.005;

  for (let pass = 0; pass < 2; pass++) {
    for (const [nx, nz] of HEX_NORMALS) {
      const over = lx * nx + lz * nz - apothem;
      if (over > 0) {
        lx -= nx * over;
        lz -= nz * over;
      }
    }
  }
  return { x: cx + lx, z: cz + lz };
}

/**
 * Resolves manual character movement smoothly across bridges, wooden railings,
 * island rims, and circular obstacles by projecting movement along bridge tangents
 * and hexagon edge normals (eliminating diagonal staircase shuddering!).
 */
export function resolveSmoothWalkStep(
  layout: ArchipelagoLayout,
  prevX: number,
  prevZ: number,
  candX: number,
  candZ: number
): { x: number; z: number; sample: WalkableSample } {
  const tryPoint = (tx: number, tz: number) => {
    const pushed = resolveObstacleCollision(layout, tx, tz);
    const s = sampleWalkableSurface(layout, pushed.x, pushed.z);
    return { x: pushed.x, z: pushed.z, sample: s };
  };

  // 1. Direct candidate step (already smooth when unobstructed)
  const direct = tryPoint(candX, candZ);
  if (direct.sample.walkable) return direct;

  // 2. If currently on a bridge (or right at a bridge entrance), clamp cleanly along the bridge tangent!
  const currSample = sampleWalkableSurface(layout, prevX, prevZ);
  if (currSample.bridgeIndex !== null) {
    const b = layout.bridges[currSample.bridgeIndex];
    const vx = b.endX - b.startX;
    const vz = b.endZ - b.startZ;
    const len = Math.hypot(vx, vz);
    if (len > 0.001) {
      const ux = vx / len;
      const uz = vz / len;
      const nx = -uz;
      const nz = ux;
      const rx = candX - b.startX;
      const rz = candZ - b.startZ;
      const projDist = rx * ux + rz * uz;
      const perp = rx * nx + rz * nz;
      const innerWalkHalfW = Math.max(0.36, b.width * 0.47 - PLAYER_COLLISION_RADIUS - 0.14) - 0.005;
      const clampedPerp = Math.max(-innerWalkHalfW, Math.min(innerWalkHalfW, perp));
      const bx = b.startX + ux * projDist + nx * clampedPerp;
      const bz = b.startZ + uz * projDist + nz * clampedPerp;
      const bridgeSlide = tryPoint(bx, bz);
      if (bridgeSlide.sample.walkable) return bridgeSlide;
    }
  }

  // 3. If currently on an island deck, project cleanly along the slanted hexagon rim!
  if (currSample.islandIndex !== null) {
    const node = layout.nodes[currSample.islandIndex];
    const hexClamped = clampPointToHex(candX, candZ, node.x, node.z, node.walkRadius);
    const hexSlide = tryPoint(hexClamped.x, hexClamped.z);
    if (hexSlide.sample.walkable) return hexSlide;
  }

  // 4. Gentle fallback: stay calmly in place without shuddering
  return { x: prevX, z: prevZ, sample: currSample };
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
  // Check bridges first when in the middle of a span so transitions onto arches feel seamless.
  // Keep walkable center lane strictly INSIDE the wooden railings (accounting for Pochacco's body radius!)
  let bestBridge: { y: number; bridgeIndex: number; t: number } | null = null;
  let blockedByBridgeRailing = false;

  for (const b of layout.bridges) {
    const vx = b.endX - b.startX;
    const vz = b.endZ - b.startZ;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 0.001) continue;
    const len = Math.sqrt(lenSq);

    const px = x - b.startX;
    const pz = z - b.startZ;
    const proj = (px * vx + pz * vz) / lenSq;
    const projDist = proj * len;
    const perpDist = Math.abs(px * vz - pz * vx) / len;
    const innerWalkHalfW = Math.max(0.36, b.width * 0.47 - PLAYER_COLLISION_RADIUS - 0.14);
    const outerRailHalfW = b.width * 0.47 + PLAYER_COLLISION_RADIUS * 0.85;

    // Inner lane extends 0.85 units onto each island deck (flat at ISLAND_TOP_Y) so even flat hex apothems
    // connect with ZERO unwalkable gap, while keeping Pochacco strictly inside the wooden railings!
    if (projDist >= -0.85 && projDist <= len + 0.85) {
      if (perpDist <= innerWalkHalfW) {
        const y = getBridgeY(proj, b.archHeight);
        if (!bestBridge || y > bestBridge.y) {
          bestBridge = { y, bridgeIndex: b.index, t: proj };
        }
      } else if (proj >= 0.0 && proj <= 1.0 && perpDist <= outerRailHalfW) {
        // Inside the wooden railing corridor from the side: never let the character clip into bridge rails!
        blockedByBridgeRailing = true;
      }
    }
  }

  if (blockedByBridgeRailing && !bestBridge) {
    return { walkable: false, y: ISLAND_TOP_Y, islandIndex: null, bridgeIndex: null };
  }

  for (const node of layout.nodes) {
    if (isPointInHex(x, z, node.x, node.z, node.walkRadius)) {
      if (bestBridge && bestBridge.t > 0.0 && bestBridge.t < 1.0) {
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
 * Gently pushes a world (x, z) point radially outside any overlapping circular island obstacles
 * so walking into pavilions, landmarks, NPCs, or streetlamps glides smoothly around them!
 */
export function resolveObstacleCollision(
  layout: ArchipelagoLayout,
  x: number,
  z: number,
  playerRadius = PLAYER_COLLISION_RADIUS
): { x: number; z: number; collided: boolean } {
  let rx = x;
  let rz = z;
  let collided = false;

  for (let pass = 0; pass < 2; pass++) {
    for (const obs of layout.obstacles) {
      const dx = rx - obs.x;
      const dz = rz - obs.z;
      const minDist = obs.radius + playerRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        collided = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = minDist - dist + 0.004;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          rx += minDist + 0.004;
        }
      }
    }
  }

  return { x: rx, z: rz, collided };
}

/** Checks if a line segment (ax, az)->(bx, bz) clips any obstacle on a given island. */
function segmentClipsIslandObstacle(
  layout: ArchipelagoLayout,
  islandIndex: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  margin = PLAYER_COLLISION_RADIUS * 0.9
): boolean {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) return false;

  for (const obs of layout.obstacles) {
    if (obs.islandIndex !== islandIndex) continue;
    const t = Math.max(0, Math.min(1, ((obs.x - ax) * vx + (obs.z - az) * vz) / lenSq));
    const px = ax + vx * t;
    const pz = az + vz * t;
    const minDist = obs.radius + margin;
    if (Math.hypot(px - obs.x, pz - obs.z) < minDist) {
      return true;
    }
  }
  return false;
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
  let prevX = currentX;
  let prevZ = currentZ;

  for (let h = 0; h < hops.length; h++) {
    const hop = hops[h];
    const bridge = layout.bridges[hop.bridgeIndex];
    const forward = bridge.fromIndex === hop.from;

    const sx = forward ? bridge.startX : bridge.endX;
    const sz = forward ? bridge.startZ : bridge.endZ;
    const ex = forward ? bridge.endX : bridge.startX;
    const ez = forward ? bridge.endZ : bridge.startZ;

    // Approach bridge entrance cleanly across island surface without clipping landmarks/pavilions/NPCs!
    const fromNode = layout.nodes[hop.from];
    if (
      h > 0 ||
      segmentClipsIslandObstacle(layout, hop.from, prevX, prevZ, sx, sz)
    ) {
      const midX = h > 0 ? fromNode.arrivalX * 0.55 + sx * 0.45 : fromNode.arrivalX;
      const midZ = h > 0 ? fromNode.arrivalZ * 0.55 + sz * 0.45 : fromNode.arrivalZ;
      const safeMid = resolveObstacleCollision(layout, midX, midZ, PLAYER_COLLISION_RADIUS);
      waypoints.push({
        x: safeMid.x,
        y: ISLAND_TOP_Y,
        z: safeMid.z,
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
    prevX = ex;
    prevZ = ez;
  }

  // Final cozy arrival spot on the target island (guaranteed obstacle-free!)
  const safeArrival = resolveObstacleCollision(
    layout,
    targetNode.arrivalX,
    targetNode.arrivalZ,
    PLAYER_COLLISION_RADIUS
  );
  waypoints.push({
    x: safeArrival.x,
    y: ISLAND_TOP_Y,
    z: safeArrival.z,
    islandIndex: targetIslandIndex,
  });

  return waypoints;
}
