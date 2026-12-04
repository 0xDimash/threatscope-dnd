/** Which flow a run uses: the rhythm board, the open world or the old room-to-room scenes. */
export type RunMode = 'board' | 'world' | 'rooms';

/** One constant switches the overworld: 'world' restores the old village. */
export const OVERWORLD: 'board' | 'world' = 'board';

/** Decides the run's flow once, from the setting captured when the run starts. */
export const runMode = (walkEnabledAtStart: boolean, overworld: 'board' | 'world' = OVERWORLD): RunMode =>
  walkEnabledAtStart ? overworld : 'rooms';
