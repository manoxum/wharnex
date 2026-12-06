import type { CliActivity } from '../activity'

/** How long a CLI that has not reported any lifecycle state yet may take to become ready before the prompt is typed. */
export const CLI_READY_WAIT_MS = 5_000
/** How long an idle CLI may take to report that it accepted the prompt before Enter is pressed again. */
export const CLI_ACCEPT_WAIT_MS = 3_000
export const CLI_SUBMIT_RETRIES = 2
const POLL_MS = 100

export type CliSubmitConfirmation = { activity: () => CliActivity; starting?: () => boolean; wait?: (ms: number) => Promise<void> }
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

async function settled(done: () => boolean, limit: number, wait: (ms: number) => Promise<void>) {
  for (let elapsed = 0; !done() && elapsed < limit; elapsed += POLL_MS) await wait(POLL_MS)
  return done()
}

/**
 * A CLI that is still starting swallows Enter and keeps the typed prompt in its input box.
 * While its terminal is new, give it a bounded moment to report its first lifecycle state;
 * a CLI that never reports one is typed into at once, as before.
 */
export async function awaitCliReady(confirmation: CliSubmitConfirmation) {
  const starting = confirmation.starting || (() => true)
  await settled(() => confirmation.activity() !== 'unknown' || !starting(), CLI_READY_WAIT_MS, confirmation.wait || pause)
  return confirmation.activity() === 'idle'
}

/**
 * Enter that arrives while the CLI is still absorbing the typed text is taken as a new line or dropped,
 * leaving the prompt unsent. Only an idle CLI can prove acceptance (it leaves idle), so only then is Enter
 * repeated; pressing it again on the already-emptied input box of an accepted prompt does nothing.
 */
export async function confirmCliSubmit(write: (data: string) => Promise<unknown>, confirmation: CliSubmitConfirmation) {
  const wait = confirmation.wait || pause
  for (let retry = 0; retry < CLI_SUBMIT_RETRIES; retry += 1) {
    if (await settled(() => confirmation.activity() !== 'idle', CLI_ACCEPT_WAIT_MS, wait)) return true
    await write('\r')
  }
  return settled(() => confirmation.activity() !== 'idle', CLI_ACCEPT_WAIT_MS, wait)
}

/** Slash, shell and memory shortcuts are handled by the CLI itself and never report a prompt lifecycle. */
export const reportsPromptLifecycle = (text: string) => !/^[/!#]/.test(text.trimStart())
