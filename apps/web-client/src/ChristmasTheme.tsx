import { useState, type CSSProperties } from 'react';
import { Snowflake } from 'lucide-react';
import { useLanguage } from './language';
import './christmas.css';

const storageKey = 'fintax_christmas';

const snowflakes = Array.from({ length: 36 }, (_, index) => {
  const duration = 9 + (index * 7 % 13);
  return {
    left: `${(index * 19 + 7) % 100}%`,
    width: `${3 + index * 5 % 6}px`,
    animationDuration: `${duration}s`,
    animationDelay: `-${(index * 1.37 % duration).toFixed(2)}s`,
    '--snow-drift': `${(index * 23 % 67) - 33}px`,
  } as CSSProperties;
});

function readPreference() {
  try {
    return localStorage.getItem(storageKey) !== 'off';
  } catch {
    return true;
  }
}

export default function ChristmasTheme() {
  const [enabled, setEnabled] = useState(readPreference);
  const { isEn } = useLanguage();
  const label = isEn ? 'Christmas' : 'Giáng sinh';

  function toggleTheme() {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(storageKey, next ? 'on' : 'off');
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  }

  return (
    <>
      {enabled && (
        <div className="christmas-scene" aria-hidden="true">
          <div className="christmas-snow">
            {snowflakes.map((style, index) => <i key={index} style={style} />)}
          </div>
          <div className="christmas-garland christmas-garland--left"><i /><i /><i /></div>
          <div className="christmas-garland christmas-garland--right"><i /><i /><i /></div>
          <div className="christmas-tree">
            <i className="christmas-tree-star" />
            <i className="christmas-tree-fir" />
            <i className="christmas-tree-lights" />
            <i className="christmas-tree-present" />
          </div>
          <div className="christmas-snowman">
            <i className="christmas-snowman-body" />
            <i className="christmas-snowman-head" />
            <i className="christmas-snowman-scarf" />
            <i className="christmas-snowman-hat" />
          </div>
        </div>
      )}
      <button type="button" className="christmas-toggle" aria-pressed={enabled} onClick={toggleTheme}>
        <Snowflake size={17} aria-hidden="true" />
        {label}
        <span className="christmas-toggle-track" aria-hidden="true" />
      </button>
    </>
  );
}
