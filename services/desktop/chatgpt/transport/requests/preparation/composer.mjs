export function createChatGPTRequestComposer({
  requireOwnedChatGPTEntry, executeChatGPTDOMScript, evaluateChatGPTDOMWithDeadline,
  chatGPTFillComposerScript, pasteChatGPTFile, wait, chatInputSettleDelay,
  throwIfChatGPTTransportAborted,
}) {
  function composerGuard(key, { webContentsId, url, generation }) {
    return (entry) => {
      throwIfChatGPTTransportAborted(entry.transportAbortSignal)
      const { wc } = requireOwnedChatGPTEntry(key, entry)
      if (wc.id !== webContentsId || wc.getURL() !== url || entry.conversationTransportGeneration !== generation) {
        throw new Error('A conversa do ChatGPT mudou durante a preparação do bundle.')
      }
    }
  }

  return async function stageChatGPTRequestComposer(key, entry, input, bootstrap, { pacedWorker = false, onFilled } = {}) {
    const { wc } = requireOwnedChatGPTEntry(key, entry)
    const assertComposerCurrent = composerGuard(key, {
      webContentsId: wc.id, url: wc.getURL(), generation: entry.conversationTransportGeneration,
    })
    assertComposerCurrent(entry)
    const script = chatGPTFillComposerScript(bootstrap)
    if (!await executeChatGPTDOMScript(key, entry, 'fill-request-composer', script)) {
      throw new Error('ChatGPT composer DOM could not be populated with the request bootstrap')
    }
    onFilled?.()
    const count = input.uploadPaths.length
    for (const [index, file] of input.uploadPaths.entries()) {
      assertComposerCurrent(entry)
      await pasteChatGPTFile(entry, file, index + 1, count, { pacedWorker })
    }
    await wait(chatInputSettleDelay(input.bytes, count))
    assertComposerCurrent(entry)
    // The upload can remount the editor. Restore only its bootstrap and use a
    // single bounded evaluation, since recovering the page could discard the ZIPs.
    if (!await evaluateChatGPTDOMWithDeadline(wc, script)) {
      throw new Error('Não foi possível restaurar o texto de abertura após o upload do bundle para o ChatGPT.')
    }
    assertComposerCurrent(entry)
    return assertComposerCurrent
  }
}
