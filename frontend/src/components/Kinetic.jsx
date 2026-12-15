import { motion } from 'framer-motion'

// Kinetic type: each word (or letter) slides up out of a mask with a short stagger.
// Used for page titles, the Command Center headline and verdict words; it is skipped for reduced-motion users via CSS.
export default function Kinetic({ text, em = 0, letters = false, delay = 0, step }) {
  const units = letters ? [...text] : text.split(' ')
  const gap = step ?? (letters ? 0.035 : 0.08)
  return <span className="kin" aria-label={text}>{units.map((u, i) => {
    const emph = em && i >= units.length - em
    return <span className="kw" key={i} aria-hidden="true"><motion.span className={emph ? 'em' : ''} initial={{ y: '115%', rotate: 5, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }}
      transition={{ delay: delay + i * gap, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>{u === ' ' ? ' ' : u}</motion.span>{!letters && i < units.length - 1 ? ' ' : ''}</span>
  })}</span>
}
