import { execFileSync } from 'node:child_process'
// GEA_PERF_HOST names the benchmark machine (an ssh host) the gate runs on
// instead of this one: a desktop, and a WSL VM above all, drifts too much for
// the gate's controls. remote.sh copies the checkouts there and runs it.
// Without it, an ssh alias `geastack-bench` in this user's ssh config is that
// machine (`ssh -G` resolves an alias to its configured HostName).
const benchAlias = (() => {
  try {
    const config = execFileSync('ssh', ['-G', 'geastack-bench'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return /^hostname (?!geastack-bench$)/m.test(config) ? 'geastack-bench' : undefined
  } catch {
    return undefined
  }
})()
const perfHost = process.env.GEA_PERF_HOST || benchAlias
if (perfHost && process.platform !== 'win32')
  execFileSync('bash', ['node/release-gate/remote.sh', '--fix-loopback'], {
    env: { ...process.env, GEA_PERF_HOST: perfHost }, stdio: 'inherit'
  })
else if (process.platform === 'linux' && process.arch === 'x64')
  execFileSync(process.execPath, ['node/release-gate/perf-gate.mjs', '--fix-loopback'], { stdio: 'inherit' })
else console.log('NOT RUN: performance measurements require Linux x64 or GEA_PERF_HOST')
