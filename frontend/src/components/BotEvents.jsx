import { useEffect, useRef } from 'react'
import { play } from '../services/audio'
import { setBot } from '../services/bot'
import { speak } from '../services/voice'
import { useWorkspace } from '../services/workspace'

// Maps real job events to PatchBot's action and a sound. It speaks and plays only when a stage changes or a repair ends.
const MAP = { graph: ['investigating', 'scan'], planner: ['explaining', 'think'], coder: ['working', 'repair'], critic: ['reviewing', 'think'] }

export default function BotEvents() {
  const { job } = useWorkspace()
  const seen = useRef({ id: null, n: 0, stage: null, done: false })
  useEffect(() => {
    if (!job) return
    const r = seen.current
    if (r.id !== job.id) Object.assign(r, { id: job.id, n: 0, stage: null, done: false })
    const ev = job.events || []
    for (let i = r.n; i < ev.length; i++) {
      const e = ev[i]
      if (e.stage !== r.stage && MAP[e.stage]) { setBot(MAP[e.stage][0]); play(MAP[e.stage][1]); r.stage = e.stage }
      if (e.stage === 'check' && /: rejected/.test(e.text)) { setBot('warning'); play('warning') }
    }
    r.n = ev.length
    if (job.status !== 'running' && !r.done) {
      r.done = true
      const res = job.result
      if (job.status === 'failed') { setBot('warning'); play('warning') }
      else if (res?.status === 'closed') { setBot('success'); play('success'); speak('The repair finished and the taint re-scan no longer finds the selected paths. This is a graph result, not a verified verdict.') }
      else if (res?.status) { setBot('warning'); play('warning'); speak(`The repair was rejected at the ${res.tries?.[res.tries.length - 1]?.stage || 'validation'} check.`) }
      setTimeout(() => setBot('idle'), 6000)
    }
  }, [job])
  return null
}
