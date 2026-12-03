import { Icon } from './controls';

export type Tab = 'explore' | 'phrases' | 'practice' | 'songs';

const LABELS = { explore: 'Explore', phrases: 'Phrases', practice: 'Practice', songs: 'Songs' } as const;

/**
 * The tabs share the board; only the deck below it changes. Explore, Phrases and Practice share the study controls
 * (a phrase is played in the key and form they show); a song sets its own view.
 */
export function ModeTabs({ tab, onChoose }: { tab: Tab; onChoose: (tab: Tab) => void }) {
  return <div className="mode-tabs" role="tablist" aria-label="Mode">{(['explore', 'practice', 'songs', 'phrases'] as const).map(value =>
    <button key={value} id={`${value}-tab`} type="button" role="tab" aria-selected={tab === value} aria-controls="deck" onClick={() => onChoose(value)}>
      {value === 'practice' && <Icon name="target" />}{LABELS[value]}
    </button>)}
  </div>;
}
