import {
  createChatGPTUtilityDownloads,
  createLegacyPlanDownload, createChatGPTBundleDownload,
  createChatGPTDownloadPublication, createChatGPTDownloadSource,
  createValidBundleMetric, createChatGPTDownloadRouter,
} from '../../chatgpt/downloads/index.mjs'

export function createDesktopDownloadRuntime(d) {
  const {
    publishPlanDownload, publishPlanDownloadError,
    publishBundleDownload, publishBundleDownloadError,
  } = createChatGPTDownloadPublication({
    sendToChatGPTKey: d.sendToChatGPTKey,
    sanitizeChatCacheKey: d.sanitizeChatCacheKey,
    parseBundleName: d.parseBundleName, path: d.path,
    wharnessBundleRequestIdFromFilename: d.wharnessBundleRequestIdFromFilename,
    expectedChatGPTBundles: d.expectedChatGPTBundles,
  })

  const {
    registerChatGPTMarkdownTranslationDownload,
    registerChatGPTTodoClassificationDownload, registerChatGPTUITestDiscoveryDownload,
  } = createChatGPTUtilityDownloads({
    expectedChatGPTTranslations: d.expectedChatGPTTranslations,
    expectedChatGPTTodoClassifications: d.expectedChatGPTTodoClassifications,
    expectedChatGPTUITestDiscoveries: d.expectedChatGPTUITestDiscoveries,
    tempPath: d.tempPath,
    MARKDOWN_TRANSLATION_TIMEOUT_MS: d.MARKDOWN_TRANSLATION_TIMEOUT_MS,
    MAX_MARKDOWN_TRANSLATION_RESULT_BYTES: d.MAX_MARKDOWN_TRANSLATION_RESULT_BYTES,
    TODO_CLASSIFICATION_TIMEOUT_MS: d.TODO_CLASSIFICATION_TIMEOUT_MS,
    MAX_TODO_CLASSIFICATION_BYTES: d.MAX_TODO_CLASSIFICATION_BYTES,
    UI_TEST_DISCOVERY_TIMEOUT_MS: d.UI_TEST_DISCOVERY_TIMEOUT_MS,
    MAX_UI_TEST_DISCOVERY_BYTES: d.MAX_UI_TEST_DISCOVERY_BYTES,
  })

  const chatGPTDownloadIsHumanBrowsing = createChatGPTDownloadSource(d.internalChatGPTBrowsers)
  const handleLegacyPlanDownload = createLegacyPlanDownload({
    tempPath: d.tempPath, maxBytes: d.MAX_PLAN_BYTES,
    requestIdFromFilename: d.wharnessPlanRequestIdFromFilename,
    validatePlanFile: d.validateWharnessPlanFile,
    publishPlan: publishPlanDownload, publishError: publishPlanDownloadError,
    humanBrowsing: chatGPTDownloadIsHumanBrowsing,
    sanitizeURL: d.sanitizeDiagnosticURL,
  })

  const recordValidBundleMetric = createValidBundleMetric({
    scheduler: d.scheduler,
    chatGPTWorkerEntries: d.chatGPTWorkerEntries,
    chatgptViews: d.chatgptViews,
    chatAgentConversationID: d.chatAgentConversationID,
    recordProviderDiagnostics: d.recordProviderDiagnostics,
  })

  const handleBundleDownload = createChatGPTBundleDownload({
    pendingDeliveries: d.pendingChatGPTBundleDeliveries,
    maxBytes: d.MAX_EXECUTION_BUNDLE_BYTES,
    pendingDirectory: d.pendingBundleDirectory,
    expectedBundles: d.expectedChatGPTBundles,
    validateBundle: d.validateWharnessBundleDownload,
    recordValidBundle: recordValidBundleMetric,
    recentlyDelivered: d.recentlyDeliveredChatGPTBundleRequestId,
    quiesceRecovery: d.quiesceChatGPTRecoveryAfterValidatedBundle,
    publishBundle: publishBundleDownload, publishError: publishBundleDownloadError,
    recordTaskEvent: d.recordChatGPTTaskEvent,
    sanitizeURL: d.sanitizeDiagnosticURL,
  })

  const { registerChatGPTPlanDownloads } = createChatGPTDownloadRouter({
    chatGPTWorkerEntries: d.chatGPTWorkerEntries,
    chatAgentWorkerActivity: d.chatAgentWorkerActivity,
    tempPath: d.tempPath,
    registerChatGPTMarkdownTranslationDownload,
    registerReleaseNotesBundleDownload: d.registerReleaseNotesBundleDownload,
    expectedChatGPTReleaseNotes: d.expectedChatGPTReleaseNotes,
    registerChatGPTTodoClassificationDownload, registerChatGPTUITestDiscoveryDownload,
    expectedChatGPTBundleForDownload: d.expectedChatGPTBundleForDownload,
    chatGPTKeyForWebContents: d.chatGPTKeyForWebContents,
    canonicalWharnexBundleDownload: d.canonicalWharnexBundleDownload,
    BundleOwnershipError: d.BundleOwnershipError, path: d.path,
    publishBundleDownloadError, handleBundleDownload, handleLegacyPlanDownload,
  })

  return {
    publishPlanDownload, publishPlanDownloadError,
    publishBundleDownload, publishBundleDownloadError,
    registerChatGPTMarkdownTranslationDownload,
    registerChatGPTTodoClassificationDownload, registerChatGPTUITestDiscoveryDownload,
    chatGPTDownloadIsHumanBrowsing,
    handleLegacyPlanDownload, recordValidBundleMetric,
    handleBundleDownload, registerChatGPTPlanDownloads,
  }
}
