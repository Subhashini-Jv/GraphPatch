// What PatchBot is doing right now. Set only from real backend events (see BotEvents.jsx).
import { useSyncExternalStore } from 'react'
export const ACTIONS = {
  idle: 'Ready', welcome: 'Welcome', thinking: 'Thinking', investigating: 'Investigating the attack path', explaining: 'Explaining the plan',
  working: 'Coder is writing a patch', reviewing: 'Critic is reviewing', warning: 'A check failed', success: 'Checks passed', listening: 'Listening',
}
let s = { action: 'idle', at: 0 }
const ls = new Set()
export const setBot = (action) => { s = { action, at: Date.now() }; ls.forEach(l => l()) }
export const useBot = () => useSyncExternalStore(cb => { ls.add(cb); return () => ls.delete(cb) }, () => s)
