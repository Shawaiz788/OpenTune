/**
 * OpenTune Neutral Ground Static Tokens (Square-inspired)
 *
 * All browse screens use flat obsidian (#0A0A0C) — zero static purple gradients.
 * Screens that respond to user Light/Dark/OLED/Accent settings read `usePreferences().theme`.
 */
export const Colors = {
  background: '#0A0A0C',
  backgroundSecondary: '#111114',
  backgroundElevated: '#18181C',
  backgroundHighlight: '#222228',
  card: '#131317',
  cardHover: '#1E1E24',

  glassSurface: 'rgba(247, 248, 250, 0.07)',
  glassSurfaceStrong: 'rgba(247, 248, 250, 0.12)',
  glassDark: 'rgba(18, 18, 22, 0.84)',
  glassBorder: 'rgba(255, 255, 255, 0.11)',
  glassSpecular: 'rgba(255, 255, 255, 0.22)',

  // Clean monochrome neutral accent (lets album covers provide all the color)
  primary: '#F7F8FA',
  primaryLight: '#FFFFFF',
  primaryDark: '#D4D6DC',
  primaryGlow: 'rgba(247, 248, 250, 0.22)',
  primarySoft: 'rgba(247, 248, 250, 0.12)',

  text: '#F7F8FA',
  textSecondary: 'rgba(247, 248, 250, 0.64)',
  textSubdued: 'rgba(247, 248, 250, 0.42)',

  border: 'rgba(247, 248, 250, 0.09)',
  borderLight: 'rgba(247, 248, 250, 0.18)',
  divider: 'rgba(247, 248, 250, 0.07)',

  heart: '#FF4D6D',
  heartInactive: 'rgba(247, 248, 250, 0.55)',
  success: '#22C55E',
  error: '#EF4444',
  warning: '#F59E0B',

  likedGradient: ['#E11D48', '#FB7185'] as const,
  miniPlayerBackground: 'rgba(22, 22, 26, 0.86)',
  tabBarBackground: 'rgba(20, 20, 24, 0.88)',
};

export const Radii = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
};

export default Colors;
