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

interface ActiveLaneSlot {
  expectedHash: string;
  colorIndex: number;
}

/**
 * Pure deterministic lane-assignment service for rendering a multi-lane commit DAG.
 * Input commits are expected in reverse chronological / topological order (newest first).
 */
export class DagLayoutService {
  compute(commits: readonly Commit[]): DagLayoutResult {
    if (commits.length === 0) {
      return { rows: [], maxLanes: 1 };
    }

    const commitHashes = new Set(commits.map((c) => c.hash));
    const lanes: (ActiveLaneSlot | null)[] = [];
    let nextColor = 0;
    let maxLanes = 1;
    const rows: CommitGraphRow[] = [];

    for (const commit of commits) {
      let laneIndex = lanes.findIndex((slot) => slot?.expectedHash === commit.hash);
      let colorIndex: number;
      const hasIncomingEdge = laneIndex !== -1;

      if (laneIndex === -1) {
        laneIndex = this.findFirstFreeLane(lanes);
        colorIndex = nextColor++;
        lanes[laneIndex] = { expectedHash: commit.hash, colorIndex };
      } else {
        colorIndex = lanes[laneIndex]!.colorIndex;
      }

      // Collapse any duplicate secondary lanes that were also waiting on this commit
      const convergedFromLanes: number[] = [];
      const convergedFromSlots: GraphLaneSlot[] = [];
      for (let i = 0; i < lanes.length; i++) {
        const slot = lanes[i];
        if (i !== laneIndex && slot?.expectedHash === commit.hash) {
          convergedFromLanes.push(i);
          convergedFromSlots.push({ lane: i, colorIndex: slot.colorIndex });
          lanes[i] = null;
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

      const visibleParents = commit.parentHashes.filter((parentHash) =>
        commitHashes.has(parentHash),
      );

      const edgesToParents: GraphEdge[] = [];

      if (visibleParents.length === 0) {
        lanes[laneIndex] = null;
      } else {
        const firstParent = visibleParents[0]!;
        const existingFirstParentLane = lanes.findIndex(
          (slot, idx) => idx !== laneIndex && slot?.expectedHash === firstParent,
        );

        if (existingFirstParentLane !== -1 && existingFirstParentLane < laneIndex) {
          // Secondary branch joins back into an earlier (leftmost) parent lane
          lanes[laneIndex] = null;
          edgesToParents.push({
            fromLane: laneIndex,
            toLane: existingFirstParentLane,
            colorIndex,
            kind: 'branch-out',
            targetHash: firstParent,
          });
        } else {
          // Continue straight along current lane toward first parent
          lanes[laneIndex] = { expectedHash: firstParent, colorIndex };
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
          let parentLane = lanes.findIndex((slot) => slot?.expectedHash === parentHash);
          let parentColor: number;

          if (parentLane === -1) {
            parentLane = this.findFirstFreeLane(lanes);
            parentColor = nextColor++;
            lanes[parentLane] = { expectedHash: parentHash, colorIndex: parentColor };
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

      maxLanes = Math.max(maxLanes, laneIndex + 1, ...activeLanes.map((l) => l + 1));

      rows.push({
        commit,
        lane: laneIndex,
        colorIndex,
        hasIncomingEdge,
        activeLanes,
        passThroughLanes,
        convergedFromLanes,
        convergedFromSlots,
        edgesToParents,
      });
    }

    return { rows, maxLanes };
  }

  private findFirstFreeLane(lanes: (ActiveLaneSlot | null)[]): number {
    const emptyIdx = lanes.findIndex((slot) => slot === null);
    if (emptyIdx !== -1) {
      return emptyIdx;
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
