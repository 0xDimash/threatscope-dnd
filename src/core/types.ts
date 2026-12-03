export type Lang = 'en' | 'kk' | 'ru'

export type HeroClass = 'guardian' | 'scout' | 'analyst'

export type Stat = 'focus' | 'insight' | 'grit'

export type RoomId = 'reception' | 'server' | 'vault' | 'network'

export const ROOM_ORDER: RoomId[] = ['reception', 'server', 'vault', 'network']

export type Rng = () => number

export interface CheckResult {
  roll: number
  total: number
  success: boolean
  crit: 'none' | 'success' | 'fail'
}
