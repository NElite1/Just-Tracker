import { encode } from 'uqr'

/** Always dark on white, in night mode too: many cameras can't read the opposite. */
export function QrCode({ text, label }) {
  const { data, size } = encode(text, { ecc: 'L', border: 3 })
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
