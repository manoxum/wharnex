export function createReleaseNotesRuntime(deps) {
  const { expectedChatGPTReleaseNotes, app, paceChatGPTWorkerSubmission, chatAgentRateLimitDelayMs, requireOwnedChatGPTEntry, waitForChatGPTSurfaceReady, targetChatGPTComposer, CHATGPT_URL, executeChatGPTDOMScript, chatGPTFillComposerScript, pasteChatGPTFile, chatInputSettleDelay, chatGPTAssistantTurnCount, submitChatGPTDraft, waitForSubmittedChatGPTConversation, wait, chatGPTHumanActionScript, noteChatGPTRateLimitGate, setChatGPTHumanAction, chatGPTHumanActionMessage, chatGPTResponseCompletionScript, chatGPTExpectedDownloadScript, reconcileChatGPTThrottleForKey, enqueueChatAgentTask, chatAgentConversationID } = deps
  function releaseNotesWorkerRuntime() {
    return {
      expectedDownloads: expectedChatGPTReleaseNotes,
      tempRoot: app.getPath('temp'),
      pace: paceChatGPTWorkerSubmission,
      rateLimitDelay: chatAgentRateLimitDelayMs,
      requireEntry: requireOwnedChatGPTEntry,
      waitSurfaceReady: waitForChatGPTSurfaceReady,
      targetComposer: (key, entry) => targetChatGPTComposer(key, CHATGPT_URL, false, entry),
      executeDOM: executeChatGPTDOMScript,
      fillScript: chatGPTFillComposerScript,
      pasteFile: (entry, filePath) => pasteChatGPTFile(entry, filePath, 1, 1, { pacedWorker: true }),
      settleDelay: (bytes) => chatInputSettleDelay(bytes, 1),
      assistantTurnCount: chatGPTAssistantTurnCount,
      submit: (key, target) => submitChatGPTDraft(key, target.entry, target.conversationUrl, target, { requireReasoningEffort: false, rateLimitExempt: false }),
      waitConversation: waitForSubmittedChatGPTConversation,
      wait,
      humanActionScript: chatGPTHumanActionScript,
      noteRateLimit: noteChatGPTRateLimitGate,
      setHumanAction: (key, kind) => setChatGPTHumanAction(key, kind, '', 'release-notes-worker'),
      humanActionMessage: chatGPTHumanActionMessage,
      responseCompletionScript: chatGPTResponseCompletionScript,
      expectedDownloadScript: chatGPTExpectedDownloadScript,
      reconcile: reconcileChatGPTThrottleForKey,
      cleanup: (task, key, conversationUrl) => enqueueChatAgentTask('DELETE_TEMP_CHAT', {
        key, requestId: task.task_id, rootRequestId: task.task_id, conversationURL: conversationUrl,
        parentTaskID: task.task_id, dedupeKey: `delete-release-notes:${chatAgentConversationID(conversationUrl)}`,
        payload: {}, maxAttempts: 4,
      }).catch((error) => console.warn(`[release-notes] temporary ChatGPT cleanup scheduling failed: ${error instanceof Error ? error.message : String(error)}`)),
    }
  }

  return { releaseNotesWorkerRuntime }
}
