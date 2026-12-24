/** Stand-ins for customer images. Tones are kept close in brightness so quick changes do not flash. */
const COLORS = [
  ['#3f8f6b', '#6fb593'],
  ['#c98a3a', '#e0b06a'],
  ['#5b83b5', '#8fadd1'],
  ['#c56a57', '#de9887'],
  ['#8a79b8', '#b0a3d3'],
  ['#7f8b55', '#a9b47f'],
  ['#4f96a3', '#84bac4'],
]

export const PLACEHOLDER_COUNT = 21

export function Placeholder({ index }: { index: number }) {
  const [a, b] = COLORS[index % COLORS.length]
  const motif = index % 3
  return (
    <svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style={{ display: 'block' }}>
      <rect width="300" height="200" fill={a} />
      {motif === 0 && (
        <>
          <circle cx="195" cy="55" r="24" fill={b} />
          <path d="M0 200V150L105 85L185 150L240 115L300 160V200Z" fill={b} />
        </>
      )}
      {motif === 1 && (
        <>
          <circle cx="150" cy="82" r="38" fill={b} />
          <path d="M70 200C70 150 105 130 150 130S230 150 230 200Z" fill={b} />
        </>
      )}
      {motif === 2 && [40, 80, 120, 160].map((y, i) => <rect key={y} x="60" y={y - 12} width={i === 3 ? 110 : 180} height="20" rx="4" fill={b} />)}
    </svg>
  )
}
