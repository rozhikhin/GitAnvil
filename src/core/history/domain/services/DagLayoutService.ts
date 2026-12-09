import type { Commit } from '../entities/Commit';

export type GraphEdgeKind = 'straight' | 'branch-out' | 'merge-in';

export interface GraphEdge {
  readonly fromLane: number;
  readonly toLane: number;
  readonly colorIndex: number;
  readonly kind: GraphEdgeKind;
  readonly targetHash: string;
}

export interface GraphLaneSlot {
  readonly lane: number;
  readonly colorIndex: number;
}

export interface CommitGraphRow {
  readonly commit: Commit;
  readonly lane: number;
  readonly colorIndex: number;
  readonly hasIncomingEdge: boolean;
  readonly activeLanes: readonly number[];
  readonly passThroughLanes: readonly GraphLaneSlot[];
  readonly convergedFromLanes: readonly number[];
  readonly convergedFromSlots: readonly GraphLaneSlot[];
  readonly edgesToParents: readonly GraphEdge[];
}

export interface DagLayoutResult {
  readonly rows: readonly CommitGraphRow[];
  readonly maxLanes: number;
}

export interface DagLayoutCursorSlot {
  readonly expectedHash: string;
  readonly colorIndex: number;
}

export interface DagLayoutCursor {
  readonly lanes: readonly (DagLayoutCursorSlot | null)[];
  readonly nextColor: number;
  readonly maxLanes: number;
}

export interface DagLayoutPageOptions {
  readonly cursor?: DagLayoutCursor | null;
  readonly hasMore?: boolean;
  readonly restrictToKnownHashes?: boolean;
}

export interface DagLayoutPageResult extends DagLayoutResult {
  readonly cursor: DagLayoutCursor | null;
}

interface ActiveLaneSlot {
  expectedHash: string;
  colorIndex: number;
}

/**
 * Pure deterministic lane-assignment service for rendering a multi-lane commit DAG.
 * Input commits are expected in reverse chronological / topological order (newest first).
 * Supports O(1) indexed lane lookup and cursor-based incremental layout across pages.
 */
export class DagLayoutService {
  compute(commits: readonly Commit[]): DagLayoutResult {
    const page = this.computePage(commits, {
      cursor: null,
      hasMore: false,
      restrictToKnownHashes: true,
    });
    return { rows: page.rows, maxLanes: page.maxLanes };
  }

  computePage(commits: readonly Commit[], options?: DagLayoutPageOptions): DagLayoutPageResult {
    const hasMore = options?.hasMore ?? false;
    const restrictToKnownHashes = options?.restrictToKnownHashes ?? !hasMore;
    const initialCursor = options?.cursor ?? null;

    if (commits.length === 0) {
      return {
        rows: [],
        maxLanes: initialCursor?.maxLanes ?? 1,
        cursor: hasMore ? initialCursor : null,
      };
    }

    const commitHashes = restrictToKnownHashes ? new Set(commits.map((c) => c.hash)) : null;
    const lanes: (ActiveLaneSlot | null)[] = [];
    const expectedHashToLanes = new Map<string, number[]>();
    let nextColor = initialCursor?.nextColor ?? 0;
    let maxLanes = initialCursor ? Math.max(1, initialCursor.maxLanes) : 1;

    if (initialCursor) {
      for (let i = 0; i < initialCursor.lanes.length; i++) {
        const slot = initialCursor.lanes[i];
        if (slot) {
          this.setLane(lanes, expectedHashToLanes, i, {
            expectedHash: slot.expectedHash,
            colorIndex: slot.colorIndex,
          });
        } else {
          lanes[i] = null;
        }
      }
    }

    const rows = new Array<CommitGraphRow>(commits.length);

    for (let rowIdx = 0; rowIdx < commits.length; rowIdx++) {
      const commit = commits[rowIdx]!;
      const matchingLanes = expectedHashToLanes.get(commit.hash);
      let laneIndex = matchingLanes && matchingLanes.length > 0 ? matchingLanes[0]! : -1;
      let colorIndex: number;
      const hasIncomingEdge = laneIndex !== -1;

      if (laneIndex === -1) {
        laneIndex = this.findFirstFreeLane(lanes);
        colorIndex = nextColor++;
        this.setLane(lanes, expectedHashToLanes, laneIndex, {
          expectedHash: commit.hash,
          colorIndex,
        });
      } else {
        colorIndex = lanes[laneIndex]!.colorIndex;
      }

      // Collapse any duplicate secondary lanes that were also waiting on this commit
      const convergedFromLanes: number[] = [];
      const convergedFromSlots: GraphLaneSlot[] = [];
      const duplicateLanes = expectedHashToLanes.get(commit.hash);
      if (duplicateLanes && duplicateLanes.length > 1) {
        const snapshot = [...duplicateLanes];
        for (const dupLane of snapshot) {
          if (dupLane !== laneIndex) {
            const slot = lanes[dupLane]!;
            convergedFromLanes.push(dupLane);
            convergedFromSlots.push({ lane: dupLane, colorIndex: slot.colorIndex });
            this.clearLane(lanes, expectedHashToLanes, dupLane);
          }
        }
      }

      // Lanes already active BEFORE this commit continues to its parents (pass straight through top->bottom)
      const passThroughLanes: GraphLaneSlot[] = [];
      for (let i = 0; i < lanes.length; i++) {
        const slot = lanes[i];
        if (i !== laneIndex && slot !== null && slot !== undefined) {
          passThroughLanes.push({ lane: i, colorIndex: slot.colorIndex });
        }
      }

      const visibleParents = commitHashes
        ? commit.parentHashes.filter((parentHash) => commitHashes.has(parentHash))
        : commit.parentHashes;

      const edgesToParents: GraphEdge[] = [];

      if (visibleParents.length === 0) {
        this.clearLane(lanes, expectedHashToLanes, laneIndex);
      } else {
        const firstParent = visibleParents[0]!;
        const existingParentLanes = expectedHashToLanes.get(firstParent);
        let existingFirstParentLane = -1;
        if (existingParentLanes) {
          for (const candidate of existingParentLanes) {
            if (candidate !== laneIndex) {
              existingFirstParentLane = candidate;
              break;
            }
          }
        }

        if (existingFirstParentLane !== -1 && existingFirstParentLane < laneIndex) {
          // Secondary branch joins back into an earlier (leftmost) parent lane
          this.clearLane(lanes, expectedHashToLanes, laneIndex);
          edgesToParents.push({
            fromLane: laneIndex,
            toLane: existingFirstParentLane,
            colorIndex,
            kind: 'branch-out',
            targetHash: firstParent,
          });
        } else {
          // Continue straight along current lane toward first parent
          this.setLane(lanes, expectedHashToLanes, laneIndex, {
            expectedHash: firstParent,
            colorIndex,
          });
          edgesToParents.push({
            fromLane: laneIndex,
            toLane: laneIndex,
            colorIndex,
            kind: 'straight',
            targetHash: firstParent,
          });
        }

        // Additional merge parents spawn or join secondary lanes
        for (let p = 1; p < visibleParents.length; p++) {
          const parentHash = visibleParents[p]!;
          const existingForParent = expectedHashToLanes.get(parentHash);
          let parentLane =
            existingForParent && existingForParent.length > 0 ? existingForParent[0]! : -1;
          let parentColor: number;

          if (parentLane === -1) {
            parentLane = this.findFirstFreeLane(lanes);
            parentColor = nextColor++;
            this.setLane(lanes, expectedHashToLanes, parentLane, {
              expectedHash: parentHash,
              colorIndex: parentColor,
            });
          } else {
            parentColor = lanes[parentLane]!.colorIndex;
          }

          edgesToParents.push({
            fromLane: laneIndex,
            toLane: parentLane,
            colorIndex: parentColor,
            kind: 'merge-in',
            targetHash: parentHash,
          });
        }
      }

      this.trimTrailingEmptyLanes(lanes);

      const activeLanes: number[] = [];
      for (let i = 0; i < lanes.length; i++) {
        if (lanes[i] !== null) {
          activeLanes.push(i);
        }
      }

      maxLanes = Math.max(maxLanes, laneIndex + 1, lanes.length);

      rows[rowIdx] = {
        commit,
        lane: laneIndex,
        colorIndex,
        hasIncomingEdge,
        activeLanes,
        passThroughLanes,
        convergedFromLanes,
        convergedFromSlots,
        edgesToParents,
      };
    }

    const nextCursor: DagLayoutCursor | null = hasMore
      ? {
          lanes: lanes.map((slot) =>
            slot ? { expectedHash: slot.expectedHash, colorIndex: slot.colorIndex } : null,
          ),
          nextColor,
          maxLanes,
        }
      : null;

    return { rows, maxLanes, cursor: nextCursor };
  }

  private setLane(
    lanes: (ActiveLaneSlot | null)[],
    expectedHashToLanes: Map<string, number[]>,
    laneIndex: number,
    slot: ActiveLaneSlot,
  ): void {
    const previous = lanes[laneIndex];
    if (previous) {
      this.removeLaneFromHashMap(expectedHashToLanes, laneIndex, previous.expectedHash);
    }
    lanes[laneIndex] = slot;
    const list = expectedHashToLanes.get(slot.expectedHash);
    if (!list) {
      expectedHashToLanes.set(slot.expectedHash, [laneIndex]);
    } else {
      // Keep lane indices sorted ascending so [0] is always the leftmost matching lane
      let inserted = false;
      for (let i = 0; i < list.length; i++) {
        if (list[i]! > laneIndex) {
          list.splice(i, 0, laneIndex);
          inserted = true;
          break;
        }
      }
      if (!inserted) {
        list.push(laneIndex);
      }
    }
  }

  private clearLane(
    lanes: (ActiveLaneSlot | null)[],
    expectedHashToLanes: Map<string, number[]>,
    laneIndex: number,
  ): void {
    const previous = lanes[laneIndex];
    if (previous) {
      this.removeLaneFromHashMap(expectedHashToLanes, laneIndex, previous.expectedHash);
    }
    lanes[laneIndex] = null;
  }

  private removeLaneFromHashMap(
    expectedHashToLanes: Map<string, number[]>,
    laneIndex: number,
    expectedHash: string,
  ): void {
    const list = expectedHashToLanes.get(expectedHash);
    if (!list) return;
    const idx = list.indexOf(laneIndex);
    if (idx !== -1) {
      list.splice(idx, 1);
      if (list.length === 0) {
        expectedHashToLanes.delete(expectedHash);
      }
    }
  }

  private findFirstFreeLane(lanes: (ActiveLaneSlot | null)[]): number {
    for (let i = 0; i < lanes.length; i++) {
      if (lanes[i] === null) {
        return i;
      }
    }
    lanes.push(null);
    return lanes.length - 1;
  }

  private trimTrailingEmptyLanes(lanes: (ActiveLaneSlot | null)[]): void {
    while (lanes.length > 0 && lanes[lanes.length - 1] === null) {
      lanes.pop();
    }
  }
}
