import { useEffect, useState } from 'react';

const FONT_SPECS = [
  '400 16px "Be Vietnam Pro"',
  '600 16px "Be Vietnam Pro"',
  '700 16px "Be Vietnam Pro"',
  'italic 400 16px "Be Vietnam Pro"',
  'italic 700 16px "Be Vietnam Pro"',
  '400 16px "Noto Sans"',
  '700 16px "Noto Sans"',
  'italic 400 16px "Noto Sans"',
  'italic 700 16px "Noto Sans"',
  '400 16px "Noto Serif"',
  '700 16px "Noto Serif"',
  'italic 400 16px "Noto Serif"',
  'italic 700 16px "Noto Serif"',
];

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return;
    let active = true;
    void Promise.all(FONT_SPECS.map((spec) => document.fonts.load(spec)))
      .then(() => document.fonts.ready)
      .then(() => {
        if (active) setReady(true);
      })
      .catch(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return ready;
}
