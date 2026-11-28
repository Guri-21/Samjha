import { useEffect, useState } from 'react';

const LABELS = {
  ai: 'Scoring: Gemini AI with built-in safety check',
  'built-in': 'Scoring: built-in (AI key not set)',
};

/** A short line saying which scorer the server is using. */
export function useScorer() {
  const [label, setLabel] = useState('');
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((health) => setLabel(LABELS[health.scorer] ?? ''))
      .catch(() => setLabel('Server not reachable'));
  }, []);
  return label;
}
