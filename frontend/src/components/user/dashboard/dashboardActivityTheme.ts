/** Warm Paper Ink heatmap & chart series (strictly token-derived, zero rainbow palette). */
export const activityHeatmapLight = ['#ebe6dc', '#dfc2b4', '#d59d84', '#cd7c5d', '#c6613f']
export const activityHeatmapDark = ['#29231f', '#4a3228', '#754431', '#a15338', '#c6613f']

export const activityAccent = '#c6613f'
export const activityAccentDeep = '#ad4f30'
export const activitySurface = '#ffffff'
export const activitySurfaceDark = '#161615'
export const activityEmpty = '#f0eee6'
export const activityEmptyDark = '#1f1e1d'
export const activityAxisLight = '#5e5d59'
export const activityAxisDark = '#b0aea5'
export const trendSmoothness = 0.32

export function activityAxisColor(dark: boolean): string {
  return dark ? activityAxisDark : activityAxisLight
}

export function activityGridColor(dark: boolean): string {
  return dark ? 'rgba(250, 249, 245, 0.08)' : 'rgba(20, 20, 19, 0.07)'
}

/** Warm Ink series for usage charts. */
export const activityTrendPalette = [
  '#c6613f',
  '#5a7048',
  '#5e5d59',
  '#9e7356',
  '#87867f',
  '#7c8c6b',
  '#b48a6c',
  '#3d3c39',
  '#a8a69d',
  '#ad4f30',
  '#6e6c65',
  '#d5c3b3'
]

export const dashboardModelTrendPalette = [
  '#d47c55', '#279e81', '#8797b4', '#528ad1',
  '#c66b8e', '#8fae57', '#9983c9', '#9e9fa9'
]
