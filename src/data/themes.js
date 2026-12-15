export const themes = [
  {
    id: 'classic',
    name: 'Classic',
    page: '#ffffff',
    style: '#d1d5db',
    font: '#1f2937',
  },
  {
    id: 'warm',
    name: 'Warm',
    page: '#fbf7f1',
    style: '#d8c9ad',
    font: '#3f2f23',
  },
  {
    id: 'slate',
    name: 'Slate',
    page: '#f5f7fa',
    style: '#9fb3c8',
    font: '#1f2d3d',
  },
  {
    id: 'mint',
    name: 'Mint',
    page: '#f6fbf8',
    style: '#a8d4bf',
    font: '#1f3a2f',
  },
  {
    id: 'noir',
    name: 'Noir',
    page: '#1a1d21',
    style: '#4b5563',
    font: '#e5e7eb',
  },
]

export const defaultTheme = themes[0]

export function getThemeById(id) {
  return themes.find((theme) => theme.id === id) || defaultTheme
}
