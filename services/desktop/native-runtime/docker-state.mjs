/** Match the runner's passive default: never wake a stopped socket-activated daemon. */
export async function mayProbeDocker(configuration, {platform,env,find,run}) {
  if (platform !== 'linux' || configuration.dockerHost) return true
  const systemctl = await find('systemctl',{platform,env,extra:configuration.toolsDirectory})
  if (!systemctl) return true
  const service = await run(systemctl,['is-active','--quiet','docker.service'],env)
  if (service.ok) return true
  const socket = await run(systemctl,['is-active','--quiet','docker.socket'],env)
  return !socket.ok
}
