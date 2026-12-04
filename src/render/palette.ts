/** ThreatScope DnD palette: dark blue, teal, violet, amber, red (ThreatScope's look). */
export const PALETTE = {
  bg: 0x070b16,
  deepBlue: 0x0b1a3a,
  blue: 0x16408f,
  teal: 0x2de2e6,
  violet: 0x8b5cf6,
  amber: 0xffb020,
  red: 0xff3b4e,
  steel: 0x6479a8,
  dark: 0x10172a,
  white: 0xe8f1ff,
  green: 0x3ecf7a,
  brown: 0x6b4a2b,
} as const;

/** Hero builder picks (look.skin / look.hair / look.color are indexes into these). */
export const SKIN_TONES = [0xf2c9a0, 0xd9a273, 0xa8744a, 0x6e4a31, 0xf4d03f, 0xffe6d5, 0x8fd16a, 0x7fb8f0];
export const HAIR_COLORS = [0x2b1d14, 0xc98a3a, 0xd9d9e8, 0x8b5cf6];
export const OUTFIT_COLORS = [0x2de2e6, 0x8b5cf6, 0xffb020, 0xff3b4e];
