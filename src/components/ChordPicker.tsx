import { pitchName, SHARPS } from '../core/music';
import type { Spelling, TriadQuality } from '../core/music';

// Minor first: the default scale is minor pentatonic, so its i chord is the first choice.
const QUALITIES: readonly TriadQuality[] = ['minor', 'major'];

/** A chord's root and quality as two selects, read as a phrase ("A minor"). Explore and Practice both use it. */
export function ChordPicker({ root, kind, spelling, onChange }: {
  root: number;
  kind: TriadQuality;
  spelling: Spelling;
  onChange: (change: { root?: number; kind?: TriadQuality }) => void;
}) {
  return <>
    <select aria-label="Chord root" value={root} onChange={e => onChange({ root: Number(e.target.value) })}>
      {SHARPS.map((_, i) => <option value={i} key={i}>{pitchName(i, spelling)}</option>)}
    </select>
    <select aria-label="Chord quality" value={kind} onChange={e => onChange({ kind: e.target.value as TriadQuality })}>
      {QUALITIES.map(quality => <option key={quality} value={quality}>{quality}</option>)}
    </select>
  </>;
}
