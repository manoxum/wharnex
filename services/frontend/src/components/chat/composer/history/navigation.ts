export type HistoryKey = {
  key: string; repeat: boolean; modified: boolean; composing: boolean
  firstLine: boolean; lastLine: boolean; now: number
}

/** Keyboard state only; attachment loading and the editor stay outside. */
export class PromptNavigation {
  private armedAt: number | undefined
  index: number | undefined

  reset() { this.armedAt = undefined; this.index = undefined }

  move(key: HistoryKey, count: number): number | undefined {
    const up = key.key === 'ArrowUp'
    const down = key.key === 'ArrowDown'
    if (key.modified || key.composing || (!up && !down) || (up && !key.firstLine) || (down && !key.lastLine)) {
      this.armedAt = undefined
      return undefined
    }
    if (key.repeat || !count) return undefined
    if (this.index === undefined) {
      if (!up) { this.armedAt = undefined; return undefined }
      const armed = this.armedAt !== undefined && key.now - this.armedAt <= 700
      this.armedAt = key.now
      if (!armed) return undefined
      this.index = count
    }
    this.armedAt = undefined
    this.index = Math.max(0, Math.min(count, this.index + (up ? -1 : 1)))
    return this.index
  }
}
