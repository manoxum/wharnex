const startedAt = Date.now()
const heard = new Set<string>()

/** A short, quiet two-note chime, generated locally with no asset or idle player. */
export function playCompletionSound(id: string, occurredAt: string) {
  const at = Date.parse(occurredAt)
  if (!Number.isFinite(at) || at < startedAt || heard.has(id)) return
  heard.add(id)
  if (heard.size > 256) heard.delete(heard.values().next().value!)
  if (typeof window.AudioContext !== 'function') return
  let context: AudioContext | undefined
  try {
    context = new window.AudioContext()
    const audio = context
    const dispose = () => { void audio.close().catch(() => undefined) }
    // Also release suspended contexts when browser autoplay restrictions apply.
    window.setTimeout(dispose, 700)
    void audio.resume().then(() => {
      if (audio.state !== 'running') return
      for (const [offset, frequency] of [[0, 660], [0.1, 880]]) {
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        const start = audio.currentTime + offset
        oscillator.type = 'sine'
        oscillator.frequency.value = frequency
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.035, start + 0.012)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16)
        oscillator.connect(gain); gain.connect(audio.destination)
        oscillator.start(start); oscillator.stop(start + 0.18)
      }
    }).catch(dispose)
  } catch { void context?.close().catch(() => undefined) }
}
