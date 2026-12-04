import type { Dungeon } from './dungeon'
import { buildFacts } from './lens'
import { ROOM_ORDER, type RoomId } from './types'

/**
 * A small, honest copy of what the real ThreatScope shows: assets with a risk score and a state,
 * events with a severity and a MITRE ATT&CK technique, and a kill-chain meter. The game's weak spots
 * play the part of the threats; the scales and thresholds are the ones from the real product.
 */
export type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical'

export const STAGES = ['reconnaissance', 'initial_access', 'c2', 'exploitation', 'lateral_movement', 'impact'] as const
export type Stage = (typeof STAGES)[number]

export interface Intel {
  /** Machine category, as in the ThreatScope event contract. */
  type: string
  /** MITRE ATT&CK technique id and name. */
  technique: string
  name: string
  severity: Severity
  stage: Stage
}

export const INTEL: Record<string, Intel> = {
  weak_password: { type: 'credential_attack', technique: 'T1110', name: 'Brute Force', severity: 'medium', stage: 'initial_access' },
  no_two_step: { type: 'credential_attack', technique: 'T1078', name: 'Valid Accounts', severity: 'high', stage: 'initial_access' },
  phishing: { type: 'phishing', technique: 'T1566', name: 'Phishing', severity: 'high', stage: 'initial_access' },
  old_software: { type: 'exploitation', technique: 'T1190', name: 'Exploit Public-Facing Application', severity: 'high', stage: 'exploitation' },
  shared_password: { type: 'lateral_movement', technique: 'T1021', name: 'Remote Services', severity: 'medium', stage: 'lateral_movement' },
  too_many_admins: { type: 'lateral_movement', technique: 'T1078.003', name: 'Local Accounts', severity: 'medium', stage: 'lateral_movement' },
  no_backups: { type: 'ransomware', technique: 'T1486', name: 'Data Encrypted for Impact', severity: 'critical', stage: 'impact' },
  exposed_backup: { type: 'data_exfiltration', technique: 'T1530', name: 'Data from Cloud Storage', severity: 'high', stage: 'impact' },
  ai_mistake: { type: 'web_attack', technique: 'T1565', name: 'Data Manipulation', severity: 'medium', stage: 'impact' },
  open_data: { type: 'recon', technique: 'T1596', name: 'Search Open Technical Databases', severity: 'low', stage: 'reconnaissance' },
  unpatched_router: { type: 'exploitation', technique: 'T1190', name: 'Exploit Public-Facing Application', severity: 'high', stage: 'exploitation' },
  data_leak: { type: 'data_exfiltration', technique: 'T1048', name: 'Exfiltration Over Alternative Protocol', severity: 'critical', stage: 'impact' },
}

const FALLBACK: Intel = { type: 'recon', technique: 'T1595', name: 'Active Scanning', severity: 'low', stage: 'reconnaissance' }
export const intelOf = (catalogId: string): Intel => INTEL[catalogId] ?? FALLBACK

export type AssetState = 'ok' | 'elevated' | 'critical' | 'compromised'
/** The real risk bands: 0-19 ok, 20-49 elevated, 50-79 critical, 80+ compromised. */
export const stateOf = (risk: number): AssetState =>
  risk >= 80 ? 'compromised' : risk >= 50 ? 'critical' : risk >= 20 ? 'elevated' : 'ok'

export type ThreatLevel = 'low' | 'guarded' | 'elevated' | 'high' | 'severe'
/** The real city-wide level, from the highest asset score. */
export const threatLevelOf = (peak: number): ThreatLevel =>
  peak >= 80 ? 'severe' : peak >= 60 ? 'high' : peak >= 40 ? 'elevated' : peak >= 20 ? 'guarded' : 'low'

export type AssetKind = 'gateway' | 'server' | 'db' | 'router'

export interface RoomAsset {
  room: RoomId
  kind: AssetKind
  criticality: number
  ip: string
  risk: number
  state: AssetState
  active: number
  contained: number
}

const ROOM_FACTS: Record<RoomId, { kind: AssetKind; criticality: number; ip: string }> = {
  reception: { kind: 'gateway', criticality: 3, ip: '10.0.1.1' },
  server: { kind: 'server', criticality: 4, ip: '10.0.2.10' },
  vault: { kind: 'db', criticality: 5, ip: '10.0.3.20' },
  network: { kind: 'router', criticality: 3, ip: '10.0.4.1' },
}

export interface Threat extends Intel {
  uid: string
  catalogId: string
  room: RoomId
  /** Found by the hero: contained, no longer a risk. */
  contained: boolean
}

export interface Overview {
  level: ThreatLevel
  peak: number
  here: RoomId
  rooms: RoomAsset[]
  threats: Threat[]
  /** Kill-chain progress 0..1 per stage, from the threats that are still active. */
  chain: Record<Stage, number>
}

const SEVERITY_ORDER: Severity[] = ['critical', 'high', 'medium', 'low', 'info']

export function buildOverview(d: Dungeon): Overview {
  const facts = buildFacts(d)
  const rooms: RoomAsset[] = ROOM_ORDER.map((room) => {
    const f = facts.rooms.find((r) => r.room === room)
    const risk = f?.risk ?? 0
    return { room, ...ROOM_FACTS[room], risk, state: stateOf(risk), active: f?.unfound ?? 0, contained: f?.found ?? 0 }
  })
  const threats: Threat[] = d.spots
    .map((s) => ({ ...intelOf(s.catalogId), uid: s.uid, catalogId: s.catalogId, room: s.room, contained: s.found }))
    .sort(
      (a, b) =>
        Number(a.contained) - Number(b.contained) ||
        SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
        ROOM_ORDER.indexOf(a.room) - ROOM_ORDER.indexOf(b.room),
    )
  const chain = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>
  for (const th of threats) if (!th.contained) chain[th.stage] += 1
  for (const s of STAGES) chain[s] = Math.min(1, Math.round((chain[s] / 2) * 100) / 100)
  const peak = Math.max(0, ...rooms.map((r) => r.risk))
  return { level: threatLevelOf(peak), peak, here: d.room, rooms, threats, chain }
}

export interface FeedEvent {
  severity: Severity
  type: string
  technique: string
  src: string
  room: RoomId
  /** The event stands for a threat that is still active (or is background noise). */
  noise: boolean
}

/** Documentation address ranges (RFC 5737): safe, never a real host. */
const SOURCES = ['203.0.113.7', '198.51.100.23', '203.0.113.88', '192.0.2.145', '198.51.100.9']

/**
 * The i-th event of the simulated live feed: the active threats come round again and again, with
 * a quiet scan between them, so the feed is never empty and never random noise.
 */
export function feedEvent(ov: Overview, i: number): FeedEvent {
  const active = ov.threats.filter((t) => !t.contained)
  const src = SOURCES[i % SOURCES.length]
  if (active.length === 0 || i % 3 === 2) {
    const room = ROOM_ORDER[i % ROOM_ORDER.length]
    return { severity: 'info', type: 'port_scan', technique: 'T1595', src, room, noise: true }
  }
  const th = active[i % active.length]
  return { severity: th.severity, type: th.type, technique: th.technique, src, room: th.room, noise: false }
}
