import type { Cell, FifthsCircle, Place } from '../core/fifths';

const OUTER = 100, MIDDLE = 70, INNER = 44;
const point = (radius: number, degrees: number) => {
  const a = (degrees - 90) * Math.PI / 180;
  return `${(radius * Math.cos(a)).toFixed(2)} ${(radius * Math.sin(a)).toFixed(2)}`;
};
/** An annular sector `spokes` twelfths of the circle wide, centred on a spoke. */
const wedge = (spoke: number, outer: number, inner: number, spokes = 1) => {
  const from = spoke * 30 - 15 * spokes, to = spoke * 30 + 15 * spokes;
  return `M${point(outer, from)}A${outer} ${outer} 0 0 1 ${point(outer, to)}L${point(inner, to)}A${inner} ${inner} 0 0 0 ${point(inner, from)}Z`;
};
const centre = (spoke: number, radius: number) => {
  const a = (spoke * 30 - 90) * Math.PI / 180;
  return { x: radius * Math.cos(a), y: radius * Math.sin(a) };
};

/**
 * The circle as drawn: majors outside, relative minors inside, the key ringed, the key's neighbourhood outlined, the song's
 * chords tinted and the chord sounding filled. Everything it shows comes from `circle` and `now`; it decides nothing.
 */
export function CircleOfFifths({ circle, now, label, centreText }: { circle: FifthsCircle; now?: Place; label: string; centreText: { main: string; sub: string } }) {
  const isNow = (c: Place) => !!now && now.spoke === c.spoke && now.ring === c.ring;
  const marked = (c: Place & { key: boolean }) => c.key || isNow(c);
  const draw = (cell: Cell) => {
    const major = cell.ring === 'major';
    const { x, y } = centre(cell.spoke, major ? (OUTER + MIDDLE) / 2 : (MIDDLE + INNER) / 2);
    const classes = ['fifths-cell', `is-${cell.ring}`, cell.diatonic && 'is-diatonic', cell.key && 'is-key',
      cell.chords.length && 'is-used', cell.chords.length && !cell.exact && 'is-altered', isNow(cell) && 'is-now'].filter(Boolean).join(' ');
    return <g key={`${cell.ring}:${cell.spoke}`} className={classes} data-name={cell.name}>
      <path d={major ? wedge(cell.spoke, OUTER, MIDDLE) : wedge(cell.spoke, MIDDLE, INNER)} />
      {cell.also
        ? <text x={x} y={y} aria-hidden="true" className="is-pair"><tspan x={x} dy="-.25em">{cell.name}</tspan><tspan x={x} dy="1.05em">{cell.also}</tspan></text>
        : <text x={x} y={y} dy=".35em" aria-hidden="true">{cell.name}</text>}
    </g>;
  };
  // The key's ring and the chord sounding draw over the neighbourhood's outline and their neighbours' edges.
  return <svg className="fifths-wheel" viewBox="-104 -104 208 208" role="img" aria-label={label}>
    {circle.cells.filter(c => !marked(c)).map(draw)}
    {/* The key's neighbourhood, its own chords, outlined as one region. */}
    <path className="fifths-near" d={wedge(circle.signature, OUTER, INNER, 3)} />
    {circle.cells.filter(marked).map(draw)}
    <g className="fifths-now" aria-hidden="true">
      <text y="-2" className="fifths-now-main">{centreText.main}</text>
      <text y="13" className="fifths-now-sub">{centreText.sub}</text>
    </g>
  </svg>;
}
