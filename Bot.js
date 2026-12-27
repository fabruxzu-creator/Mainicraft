const bedrock = require('bedrock-protocol')

const host = process.env.MC_HOST
const port = parseInt(process.env.MC_PORT || '19132', 10)
const username = process.env.MC_USERNAME || 'BotAFK'
const offline = process.env.MC_OFFLINE !== 'false' // Por defecto true (offline)

if (!host) {
  console.error('Falta la variable MC_HOST en los Secrets de GitHub.')
  process.exit(1)
}

let reconnectTimer = null
let afkInterval = null

function cleanTimers() {
  if (afkInterval) {
    clearInterval(afkInterval)
    afkInterval = null
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

function startBot() {
  cleanTimers()
  console.log(`[BOT] Conectando a ${host}:${port} como "${username}" (offline: ${offline})...`)

  let client
  try {
    client = bedrock.createClient({
      host,
      port,
      username,
      offline,
      connectTimeout: 20000
      // Sin "version" fija para que negocie automáticamente la última versión
    })
  } catch (err) {
    console.error('[ERROR] No se pudo iniciar el cliente:', err.message)
    scheduleReconnect()
    return
  }

  client.on('spawn', () => {
    console.log('[BOT] Conectado y dentro del servidor. Modo AFK activo.')

    // Cada 90 segundos mueve el brazo para evitar que el servidor lo expulse por inactividad
    afkInterval = setInterval(() => {
      try {
        client.write('animate', {
          action_id: 1,
          runtime_entity_id: client.entityId
        })
        console.log('[BOT] Pulso anti-AFK enviado.')
      } catch (e) {
        console.log('[WARN] No se pudo enviar el pulso anti-AFK:', e.message)
      }
    }, 90000)
  })

  client.on('disconnect', (packet) => {
    console.log('[BOT] Desconectado por el servidor:', packet?.message || packet)
    cleanTimers()
    scheduleReconnect()
  })

  client.on('error', (err) => {
    console.error('[ERROR]', err.message)
  })

  client.on('close', () => {
    console.log('[BOT] Conexión cerrada.')
    cleanTimers()
    scheduleReconnect()
  })
}

function scheduleReconnect() {
  if (reconnectTimer) return
  console.log('[BOT] Reintentando conexión en 20 segundos...')
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    startBot()
  }, 20000)
}

process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT]', err.message)
  cleanTimers()
  scheduleReconnect()
})

startBot()
