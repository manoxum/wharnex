/** Bound cross-window polling and share in-flight native CLI reads by profile. */
export function createUsageSampler(read, { ttl = 5000, maxEntries = 16, now = Date.now } = {}) {
  const samples = new Map()
  const sampleUsage = (query) => {
    const { engine, accountId } = query || {}
    if (!['codex', 'claude'].includes(engine)) return Promise.reject(new Error('Engine CLI desconhecido.'))
    if (!/^(?:default|account-[a-f0-9-]{36})$/.test(accountId || '')) {
      return Promise.reject(new Error('Conta CLI inválida.'))
    }
    const key = `${engine}:${accountId}`
    const cached = samples.get(key)
    if (cached && (cached.pending || now() - cached.at < ttl)) return cached.promise
    if (samples.size >= maxEntries) {
      const settled = [...samples].find(([, value]) => !value.pending)
      if (settled) samples.delete(settled[0])
      else return Promise.reject(new Error('Leituras de consumo ocupadas. Tente novamente.'))
    }
    const sample = { pending: true, at: 0 }
    sample.promise = Promise.resolve().then(() => read({ engine, accountId })).then(
      (value) => { sample.pending = false; sample.at = now(); return value },
      (error) => { if (samples.get(key) === sample) samples.delete(key); throw error },
    )
    samples.set(key, sample)
    return sample.promise
  }
  sampleUsage.invalidate = ({ engine, accountId }) => samples.delete(`${engine}:${accountId}`)
  return sampleUsage
}
