import { motion, useReducedMotion } from 'motion/react'

const rowPositions = [7, 28, 49, 70, 91]
const lightsPerRow = 22

function getWaveY(rowIndex, progress) {
  const baseline = rowPositions[rowIndex] * 10
  const phase = rowIndex * 0.8
  return baseline + Math.sin(progress * Math.PI * 4 + phase) * 34
}

function createGarlandPath(rowIndex) {
  const points = Array.from({ length: 121 }, (_, index) => {
    const x = index * 10
    const y = getWaveY(rowIndex, index / 120)
    return `${index === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)}`
  })

  return points.join(' ')
}

export default function AnimatedWallBackground() {
  const shouldReduceMotion = useReducedMotion()
  const lights = rowPositions.flatMap((_, rowIndex) => (
    Array.from({ length: lightsPerRow }, (_, lightIndex) => {
      const progress = (lightIndex + 0.5) / lightsPerRow
      const left = progress * 100
      const top = (getWaveY(rowIndex, progress) + 18) / 10
      const timingOffset = rowIndex * 7 + lightIndex

      return {
        key: `${rowIndex}-${lightIndex}`,
        left,
        top,
        duration: 2.6 + (timingOffset % 9) * 0.24,
        delay: (timingOffset % 11) * 0.14,
      }
    })
  ))

  return (
    <div aria-hidden="true" className="animated-wall-background">
      <div className="wall-plaster-texture" />
      <motion.div
        animate={shouldReduceMotion ? undefined : {
          x: ['-5%', '7%', '-5%'],
          y: ['0%', '12%', '0%'],
          opacity: [0.25, 0.48, 0.25],
          scale: [1, 1.12, 1],
        }}
        className="wall-ambient-glow wall-ambient-glow--rose"
        transition={{ duration: 21, ease: 'easeInOut', repeat: Infinity }}
      />
      <motion.div
        animate={shouldReduceMotion ? undefined : {
          x: ['6%', '-7%', '6%'],
          y: ['8%', '-6%', '8%'],
          opacity: [0.22, 0.42, 0.22],
          scale: [1.08, 0.94, 1.08],
        }}
        className="wall-ambient-glow wall-ambient-glow--gold"
        transition={{ duration: 26, ease: 'easeInOut', repeat: Infinity }}
      />
      <svg
        aria-hidden="true"
        className="wall-garlands"
        preserveAspectRatio="none"
        viewBox="0 0 1200 1000"
      >
        {rowPositions.map((_, rowIndex) => (
          <path
            className="wall-garland-wire"
            d={createGarlandPath(rowIndex)}
            key={rowIndex}
          />
        ))}
      </svg>
      {lights.map((light) => (
        <motion.span
          animate={shouldReduceMotion ? undefined : {
            opacity: [0.58, 1, 0.74, 1],
            scale: [0.88, 1.12, 0.94, 1],
          }}
          className="wall-light-bulb"
          key={light.key}
          style={{ left: `${light.left}%`, top: `${light.top}%` }}
          transition={{
            delay: light.delay,
            duration: light.duration,
            ease: 'easeInOut',
            repeat: Infinity,
          }}
        />
      ))}
    </div>
  )
}
