import type { RoomId } from '../core/types';

export type TaskKind = 'phish' | 'timing' | 'cipher' | 'sequence';

const KIND: Record<RoomId, TaskKind> = {
  reception: 'phish',
  server: 'timing',
  vault: 'cipher',
  network: 'sequence',
};

export function taskForRoom(room: RoomId): TaskKind {
  return KIND[room];
}
