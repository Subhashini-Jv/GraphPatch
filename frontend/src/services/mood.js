// PatchBot's expression: real backend events first (bot store), then what the current screen is about.
import { useLocation } from 'react-router-dom'
import { useBot } from './bot'
import { useVoice } from './voice'

const FROM_ACTION = { investigating: 'scanning', explaining: 'thinking', working: 'coding', reviewing: 'critic', warning: 'worried', success: 'success', welcome: 'greeting', thinking: 'thinking', listening: 'surprised' }
const FROM_ROUTE = [['/repositories', 'greeting'], ['/scanner', 'scanning'], ['/taint-graph', 'scanning'], ['/agents', 'thinking'], ['/patch-review', 'coding'], ['/validation', 'checking'], ['/settings', 'wink'], ['/tour', 'greeting'], ['/reports', 'happy'], ['/overview', 'happy']]

export function useMood(offline = false) {
  const { pathname } = useLocation(), bot = useBot(), voice = useVoice()
  if (offline) return { mood: 'sleepy', talking: false }
  const byRoute = FROM_ROUTE.find(([p]) => pathname.startsWith(p))?.[1] || 'happy'
  return { mood: FROM_ACTION[bot.action] || byRoute, talking: voice.speaking }
}
