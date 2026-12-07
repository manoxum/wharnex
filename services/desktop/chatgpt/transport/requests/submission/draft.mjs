const SEND_CONTROL_CHECKS = 10
const SEND_CONTROL_SETTLE_MS = 200

export function createChatGPTDraftSubmission({
  chatAgentWorkerActivity, targetChatGPTComposer, normalizeChatGPTReasoningEffort,
  canonicalChatGPTConversationURL, sameConversationURL,
  ensureChatGPTReasoningEffort, executeChatGPTDOMScript,
  reasoningEffortStateScript, CHATGPT_BEHAVIOR, requireOwnedChatGPTEntry,
  stepChatGPTReasoningEffortToward, markChatGPTAffinitySubmitted,
  submitWithoutReplay, chatAgentRateLimitDelayMs, ChatGPTRateLimitDeferral,
  chatGPTSubmissions, chatGPTSubmitScript,
  ensureSelectedChatGPTModel,
  wait,
}) {
  async function submitChatGPTDraft(key, entryOverride = undefined, expectedURL = '', preparedTarget = undefined, { requireReasoningEffort = true, rateLimitExempt = true, beforeDispatch = undefined, verifyOnly = false } = {}) {
    if (!verifyOnly) chatAgentWorkerActivity.set('submitting')
    const target = preparedTarget || await targetChatGPTComposer(key, '', false, entryOverride)
    const wc = target.wc
    const composerURL = wc.getURL()
    const generation = target.entry.conversationTransportGeneration
    const reasoningEffort = normalizeChatGPTReasoningEffort(target.reasoningEffort || target.entry.reasoningEffort || 'high')
    const expectedConversation = canonicalChatGPTConversationURL(expectedURL)
    const assertExpectedConversation = () => {
      if (!expectedConversation) return
      if (!sameConversationURL(wc.getURL(), expectedConversation)) {
        throw new Error('A conversa ChatGPT mudou durante a preparação; o pedido não foi enviado para evitar escrever noutra conversa.')
      }
    }
    const assertSameComposer = () => {
      requireOwnedChatGPTEntry(key, target.entry)
      target.entry.transportAbortSignal?.throwIfAborted()
      assertExpectedConversation()
      if (wc.getURL() !== composerURL || target.entry.conversationTransportGeneration !== generation) {
        throw new Error('A conversa do ChatGPT mudou durante a preparação do envio.')
      }
    }
    assertSameComposer()
    // A confirmed local choice is applied only before upload. After attachment
    // this operation verifies it, refusing a provider-side change before send.
    await ensureSelectedChatGPTModel?.(key, target.entry, { allowChange: verifyOnly })
    assertSameComposer()
    let effort
    try {
      effort = await ensureChatGPTReasoningEffort({
        target: reasoningEffort,
        waitForControl: verifyOnly,
        observe: () => {
          assertSameComposer()
          return executeChatGPTDOMScript(key, target.entry, 'reasoning-effort-state', reasoningEffortStateScript(CHATGPT_BEHAVIOR))
        },
        cycle: async () => {
          assertSameComposer()
          await stepChatGPTReasoningEffortToward(key, target.entry, reasoningEffort)
        },
      })
    } catch (error) {
      // Utility workers may continue at the account's current effort level.
      if (requireReasoningEffort) throw error
      console.warn(`[chatgpt-effort] key=${key} could not reach ${reasoningEffort}, submitting at whatever level ChatGPT is currently on instead: ${error instanceof Error ? error.message : String(error)}`)
      effort = { effort: `unconfirmed(wanted ${reasoningEffort})`, changed: false, cycles: 0 }
    }
    console.log(`[chatgpt-effort] key=${key} target=${effort.effort} observed=${effort.observedEffort || effort.effort} changed=${effort.changed} cycles=${effort.cycles}`)
    if (verifyOnly) return effort
    markChatGPTAffinitySubmitted(target.entry.affinity)
    const method = 'dom-click'
    const result = await submitWithoutReplay({
      beforeSubmit: assertDispatchAllowed,
      beginObservation: () => chatGPTSubmissions.expect(wc.id),
      submit: async () => {
        const source = chatGPTSubmitScript()
        for (let check = 0; check < SEND_CONTROL_CHECKS; check++) {
          if (check > 0) await wait(SEND_CONTROL_SETTLE_MS)
          await assertDispatchAllowed()
          const clicked = await wc.executeJavaScript(source, true)
          if (clicked === true) return
          if (clicked !== false) throw new Error('ChatGPT returned an unknown send control result')
        }
        throw new Error('ChatGPT send button is unavailable')
      },
    })
    if (result.accepted) {
      console.log(`[chatgpt-submit] accepted key=${key} method=${method} request=${result.requestId}`)
    } else {
      console.info(`[chatgpt-submit] dispatched-unconfirmed key=${key} method=${method} evidence=${result.observationError || 'POST confirmation unavailable'}; continuing supervision without replay`)
    }
    chatAgentWorkerActivity.set('processing')
    return result

    async function assertDispatchAllowed() {
      assertExpectedConversation()
      if (typeof beforeDispatch === 'function') await beforeDispatch()
      assertSameComposer()
      if (!rateLimitExempt) {
        const suspension = chatAgentRateLimitDelayMs()
        if (suspension > 0) throw new ChatGPTRateLimitDeferral(suspension)
      }
    }
  }

  const verifyChatGPTDraft = (key, target, requireReasoningEffort = true) => submitChatGPTDraft(key, target.entry, target.conversationUrl, target, { requireReasoningEffort, verifyOnly: true })
  return { submitChatGPTDraft, verifyChatGPTDraft }
}
