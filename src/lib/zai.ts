// Lightweight ZAI manager: lazy-loads the SDK, exposes init and status
let ZAI: any
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  ZAI = require('z-ai-web-dev-sdk')
} catch (e) {
  ZAI = undefined
}

const USE_ZAI = process.env.USE_ZAI === 'true'

let zaiInstance: any = null
let zaiInitAttempted = false
let zaiInitError: any = null

export async function initZai() {
  zaiInitAttempted = true
  if (!USE_ZAI || !ZAI) return null

  if (zaiInstance) return zaiInstance

  try {
    zaiInstance = await ZAI.create()
    return zaiInstance
  } catch (err) {
    zaiInitError = err
    console.warn('ZAI init failed:', (err as any)?.message || err)
    return null
  }
}

export function getZaiStatus() {
  return {
    useZai: USE_ZAI,
    initialized: !!zaiInstance,
    attempted: zaiInitAttempted,
    error: zaiInitError ? (zaiInitError.message || String(zaiInitError)) : null,
  }
}

export function getZaiInstance() {
  return zaiInstance
}

export default { initZai, getZaiStatus, getZaiInstance }
