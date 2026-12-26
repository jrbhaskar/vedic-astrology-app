import type { ChartSnapshot } from '../types';

interface VedicChartSvgProps {
  chart: ChartSnapshot;
  vargaKey: string; // 'D1' | 'D9' | 'D10' | ...
  title: string;
  subtitle?: string;
  styleMode: 'NORTH' | 'SOUTH';
  signs: { index: number; name: string; sanskrit: string; abbr: string; lord: string }[];
}

interface PlacedItem {
  label: string;
  color: string;
  tooltip: string;
}

const NORTH_HOUSE_CENTERS: Record<number, { x: number; y: number; sx: number; sy: number }> = {
  1: { x: 200, y: 92, sx: 200, sy: 174 },
  2: { x: 100, y: 40, sx: 100, sy: 82 },
  3: { x: 46, y: 100, sx: 84, sy: 100 },
  4: { x: 100, y: 200, sx: 174, sy: 200 },
  5: { x: 46, y: 300, sx: 84, sy: 300 },
  6: { x: 100, y: 360, sx: 100, sy: 320 },
  7: { x: 200, y: 308, sx: 200, sy: 230 },
  8: { x: 300, y: 360, sx: 300, sy: 320 },
  9: { x: 354, y: 300, sx: 316, sy: 300 },
  10: { x: 300, y: 200, sx: 226, sy: 200 },
  11: { x: 354, y: 100, sx: 316, sy: 100 },
  12: { x: 300, y: 40, sx: 300, sy: 82 },
};

// South Indian fixed sign grid coordinates (row, col in 4x4)
const SOUTH_SIGN_CELLS: Record<number, { row: number; col: number }> = {
  11: { row: 0, col: 0 }, // Pisces
  0: { row: 0, col: 1 },  // Aries
  1: { row: 0, col: 2 },  // Taurus
  2: { row: 0, col: 3 },  // Gemini
  10: { row: 1, col: 0 }, // Aquarius
  3: { row: 1, col: 3 },  // Cancer
  9: { row: 2, col: 0 },  // Capricorn
  4: { row: 2, col: 3 },  // Leo
  8: { row: 3, col: 0 },  // Sagittarius
  7: { row: 3, col: 1 },  // Scorpio
  6: { row: 3, col: 2 },  // Libra
  5: { row: 3, col: 3 },  // Virgo
};

function chunkItems<T>(items: T[], perLine: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += perLine) {
    rows.push(items.slice(i, i + perLine));
  }
  return rows;
}

export function VedicChartSvg({ chart, vargaKey, title, subtitle, styleMode, signs }: VedicChartSvgProps) {
  const lagnaSign = vargaKey === 'D1'
    ? chart.ascendant.sign_index
    : (chart.ascendant.vargas[vargaKey] ?? chart.ascendant.sign_index);

  // Build map of sign_index -> list of planet labels
  const bySign: Record<number, PlacedItem[]> = {};
  for (let s = 0; s < 12; s++) bySign[s] = [];

  bySign[lagnaSign].push({
    label: 'Asc',
    color: '#a65e1e',
    tooltip: `Ascendant in ${signs[lagnaSign]?.name ?? ''}`,
  });

  for (const p of chart.planets) {
    const sIdx = vargaKey === 'D1' ? p.sign_index : (p.vargas[vargaKey] ?? p.sign_index);
    const suffix = `${p.is_retrograde && p.name !== 'Rahu' && p.name !== 'Ketu' ? '(R)' : ''}${p.is_combust ? '*' : ''}`;
    bySign[sIdx].push({
      label: `${p.abbr}${suffix}`,
      color: p.color,
      tooltip: `${p.name} — ${signs[sIdx]?.name ?? ''} ${vargaKey === 'D1' ? p.dms : ''} (${p.dignity})`,
    });
  }

  return (
    <div className="chart-frame">
      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <div>
          <strong style={{ fontSize: '0.94rem', color: '#1b2230' }}>{title}</strong>
          {subtitle && (
            <span style={{ fontSize: '0.76rem', color: '#767d8b', marginLeft: 8 }}>{subtitle}</span>
          )}
        </div>
        <span className="badge badge-neutral">{styleMode === 'NORTH' ? 'North Indian' : 'South Indian'}</span>
      </div>

      {styleMode === 'NORTH' ? (
        <svg viewBox="0 0 400 400" className="chart-svg" role="img" aria-label={title}>
          <rect x="4" y="4" width="392" height="392" fill="#fdfaf3" stroke="#b9a98f" strokeWidth="2" rx="4" />
          {/* Diagonals */}
          <line x1="4" y1="4" x2="396" y2="396" stroke="#b9a98f" strokeWidth="1.4" />
          <line x1="396" y1="4" x2="4" y2="396" stroke="#b9a98f" strokeWidth="1.4" />
          {/* Inner Diamond */}
          <polygon points="200,4 396,200 200,396 4,200" fill="rgba(166, 94, 30, 0.03)" stroke="#a65e1e" strokeWidth="1.5" />

          {Array.from({ length: 12 }, (_, idx) => {
            const house = idx + 1;
            const signIdx = (lagnaSign + idx) % 12;
            const c = NORTH_HOUSE_CENTERS[house];
            const items = bySign[signIdx].filter((it) => !(house === 1 && it.label === 'Asc'));
            const rows = chunkItems(items, house === 1 || house === 4 || house === 7 || house === 10 ? 3 : 2);
            const startY = c.y - ((rows.length - 1) * 15) / 2;

            return (
              <g key={house}>
                {/* Sign Number (1..12) */}
                <text
                  x={c.sx}
                  y={c.sy}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#8c7a60"
                  fontWeight="600"
                >
                  {signIdx + 1}
                </text>
                {house === 1 && (
                  <text
                    x={c.x}
                    y={c.y - 28}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="Inter, sans-serif"
                    fontWeight="700"
                    fill="#a65e1e"
                  >
                    LAGNA
                  </text>
                )}
                {rows.map((row, rIdx) => (
                  <text
                    key={rIdx}
                    x={c.x}
                    y={startY + rIdx * 16}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="12.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                  >
                    {row.map((item, iIdx) => (
                      <tspan key={item.label} fill={item.color}>
                        {iIdx > 0 ? ' ' : ''}
                        {item.label}
                        <title>{item.tooltip}</title>
                      </tspan>
                    ))}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      ) : (
        <svg viewBox="0 0 400 400" className="chart-svg" role="img" aria-label={title}>
          <rect x="4" y="4" width="392" height="392" fill="#fdfaf3" stroke="#b9a98f" strokeWidth="2" rx="4" />
          {/* Center box info */}
          <rect x="102" y="102" width="196" height="196" fill="#f7f1e6" stroke="#b9a98f" strokeWidth="1.2" />
          <text x="200" y="186" textAnchor="middle" fontFamily="Cormorant Garamond, serif" fontSize="22" fontWeight="700" fill="#1b2230">
            {vargaKey}
          </text>
          <text x="200" y="210" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="12" fill="#6e3d11" fontWeight="600">
            Lagna: {signs[lagnaSign]?.name}
          </text>
          <text x="200" y="229" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="10.5" fill="#767d8b">
            {chart.ayanamsa_key} · {chart.node_type === 'TRUE_NODE' ? 'True Node' : 'Mean Node'}
          </text>

          {Array.from({ length: 12 }, (_, sIdx) => {
            const cell = SOUTH_SIGN_CELLS[sIdx];
            const x = 4 + cell.col * 98;
            const y = 4 + cell.row * 98;
            const isLagna = sIdx === lagnaSign;
            const items = bySign[sIdx];
            const rows = chunkItems(items, 2);

            return (
              <g key={sIdx}>
                <rect
                  x={x}
                  y={y}
                  width="98"
                  height="98"
                  fill={isLagna ? 'rgba(166, 94, 30, 0.09)' : 'transparent'}
                  stroke="#b9a98f"
                  strokeWidth="1.2"
                />
                {isLagna && (
                  <line x1={x} y1={y + 18} x2={x + 18} y2={y} stroke="#a65e1e" strokeWidth="2.2" />
                )}
                <text x={x + 6} y={y + 15} fontSize="9.5" fontFamily="Inter, sans-serif" fontWeight="600" fill="#8c7a60">
                  {signs[sIdx]?.abbr}
                </text>
                {rows.map((row, rIdx) => (
                  <text
                    key={rIdx}
                    x={x + 49}
                    y={y + 42 + rIdx * 17}
                    textAnchor="middle"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                  >
                    {row.map((item, iIdx) => (
                      <tspan key={item.label} fill={item.color}>
                        {iIdx > 0 ? ' ' : ''}
                        {item.label}
                        <title>{item.tooltip}</title>
                      </tspan>
                    ))}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      )}
      <div style={{ fontSize: '0.72rem', color: '#767d8b', marginTop: 8, textAlign: 'center' }}>
        <span className="mono">(R)</span> Retrograde &nbsp;·&nbsp; <span className="mono">*</span> Combust &nbsp;·&nbsp; Hover any planet for exact degree &amp; dignity
      </div>
    </div>
  );
}
