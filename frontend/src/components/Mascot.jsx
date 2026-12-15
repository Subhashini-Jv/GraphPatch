import { motion } from 'framer-motion'
import PatchBotFace, { MOODS } from './PatchBotFace'

// state: idle | greeting | talking | thinking | success   (Rive/Lottie can replace this image later; the states stay the same)
export default function Mascot({ state = 'idle', mood, talking, size = 120, className = '' }) {
  const m = mood || (MOODS[state] ? state : state === 'talking' ? 'happy' : 'idle')
  return <div className={`mascot ${state} ${className}`} style={{ width: size, height: size }}>
    {(state === 'talking' || state === 'thinking') && <><i className="ring r1" /><i className="ring r2" /></>}
    <motion.div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }} initial={{ y: 40, opacity: 0, scale: .8 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 14 }}>
      <PatchBotFace mood={m} talking={talking ?? state === 'talking'} size={size * .92} /></motion.div>
    {state === 'thinking' && <span className="dots"><b/><b/><b/></span>}
    {state === 'success' && <span className="spark">✓</span>}
  </div>
}
