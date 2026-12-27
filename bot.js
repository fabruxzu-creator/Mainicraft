const bedrock = require('bedrock-protocol')
const host = process.env.MC_HOST
const port = parseInt(process.env.MC_PORT || '19132', 10)
const username = process.env.MC_USERNAME || 'BotAFK'
const offline = process.env.MC_OFFLINE !== 'false'

function startBot() {
  const client = bedrock.createClient({ host, port, username, offline, connectTimeout: 20000 })
  client.on('spawn', () => {
    console.log('Bot conectado.')
    client._afk = setInterval(() => {
      try { client.write('animate', { action_id: 1, runtime_entity_id: client.entityId }) } catch (e) {}
    }, 90000)
  })
  client.on('close', () => {
    clearInterval(client._afk)
    setTimeout(startBot, 20000)
  })
  client.on('error', (err) => console.error(err.message))
}
startBot()
