const bedrock = require('bedrock-protocol')

const host = process.env.MC_HOST
const port = parseInt(process.env.MC_PORT || '19132', 10)
const username = process.env.MC_USERNAME || 'BotAFK'
const offline = process.env.MC_OFFLINE !== 'false'

if (!host) {
  console.error('[ERROR] Falta MC_HOST en los Secrets de GitHub.')
  process.exit(1)
}

let client = null
let afkInterval = null
let reconnectTimer = null
let isReconnecting = false

function clearTimers() {
  if (afkInterval) {
    clearInterval(afkInterval)
    afkInterval = null
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

function scheduleReconnect(reason) {
  if (isReconnecting) return
  isReconnecting = true
  clearTimers()

  if (client) {
    try {
      client.removeAllListeners()
      client.close()
    } catch (_) {}
    client = null
  }

  console.log(`[BOT] Reconexión programada en 25s (${reason}).`)
  reconnectTimer = setTimeout(() => {
    isReconnecting = false
    startBot()
  }, 25000)
}

function startBot() {
  clearTimers()
  isReconnecting = false

  const options = {
    host,
    port,
    offline,
    connectTimeout: 60000
  }

  // En modo online (Microsoft/Xbox), el gamertag lo define la cuenta autenticada
  if (offline) {
    options.username = username
  }

  console.log(`[BOT] Conectando a ${host}:${port} (offline=${offline})...`)

  try {
    client = bedrock.createClient(options)
  } catch (err) {
    console.error('[ERROR] Fallo al crear cliente:', err && err.message ? err.message : err)
    scheduleReconnect('error al iniciar')
    return
  }

  client.on('spawn', () => {
    console.log('[BOT] Conectado y dentro del servidor. Modo AFK activo.')

    afkInterval = setInterval(() => {
      if (!client) return
      try {
        client.write('animate', {
          action_id: 1,
          runtime_entity_id: client.entityId
        })
        console.log('[BOT] Pulso anti-AFK enviado.')
      } catch (err) {
        console.log('[WARN] No se pudo enviar pulso anti-AFK:', err && err.message ? err.message : err)
      }
    }, 90000)
  })

  client.on('disconnect', (packet) => {
    const msg = packet && packet.message ? packet.message : JSON.stringify(packet || {})
    console.log('[BOT] Desconectado por el servidor:', msg)
    scheduleReconnect('disconnect')
  })

  client.on('error', (err) => {
    const msg = err && err.message ? err.message : String(err)
    console.error('[ERROR]', msg)
    if (msg.toLowerCase().includes('timed out')) {
      scheduleReconnect('connect timed out')
    }
  })

  client.on('close', () => {
    console.log('[BOT] Conexión cerrada.')
    scheduleReconnect('close')
  })
}

process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT]', err && err.message ? err.message : err)
  scheduleReconnect('uncaughtException')
})

process.on('unhandledRejection', (reason) => {
  console.error('[UNHANDLED]', reason)
  scheduleReconnect('unhandledRejection')
})

startBot()
