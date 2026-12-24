// Sunucuda PM2 tanımı (deploy kullanıcısı): pm2 startOrReload ~/sayfa/server/deploy/ecosystem.config.cjs
// Tek süreç: deneme sınırı ve nonce'lar bellekte, çoğaltma (cluster) YAPMA.
module.exports = { apps: [{
  name: 'sayfa-api', cwd: __dirname + '/..', script: 'index.mjs', exec_mode: 'fork', instances: 1,
  max_memory_restart: '400M', restart_delay: 2000, env: { NODE_ENV: 'production', TRUST_PROXY: '1' }
}] };
