/** Which flow a run uses: the open world or the old room-to-room scenes. */
export type RunMode = 'world' | 'rooms';

/** Decides the run's flow once, from the setting captured when the run starts. */
export const runMode = (walkEnabledAtStart: boolean): RunMode =>
  walkEnabledAtStart ? 'world' : 'rooms';
