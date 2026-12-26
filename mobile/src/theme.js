// The same colours as the website (src/index.css).
export const colors = {
  ink: '#12263f',
  paper: '#faf6ee',
  white: '#ffffff',
  saffron: '#ffb347',
  good: '#0f7a45',
  mid: '#9a5b00',
  bad: '#b3261e',
  grey: '#64748b',
  line: '#d0d4da',
  muted: '#55637a',
};

// Each result has a symbol as well as a colour.
export const MARKS = {
  understood: { symbol: '✓', color: colors.good, on: colors.white, box: '#dcfce7' },
  partly: { symbol: '!', color: colors.mid, on: colors.white, box: '#fef3c7' },
  wrong: { symbol: '✕', color: colors.bad, on: colors.white, box: '#fee2e2' },
  unscored: { symbol: '?', color: colors.grey, on: colors.white, box: '#f1f5f9' },
};
