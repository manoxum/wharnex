
export function createChatGPTDownloadPublication({
  sendToChatGPTKey,
  wharnessBundleRequestIdFromFilename,
  expectedChatGPTBundles,
}) {
  function publishPlanDownload(payload) {
    sendToChatGPTKey(payload?.cacheKey || '', 'wharness:chatgpt:plan-downloaded', payload)
  }

  function publishPlanDownloadError(message, filename = '', cacheKey = '') {
    console.error(`[chatgpt-plan-download] ${message}${filename ? ` file=${filename}` : ''}${cacheKey ? ` key=${cacheKey}` : ''}`)
    sendToChatGPTKey(cacheKey, 'wharness:chatgpt:plan-download-error', { message, filename, cacheKey })
  }

  function publishBundleDownload(payload, routingKey = '') {
    sendToChatGPTKey(routingKey || payload?.cacheKey || '', 'wharness:chatgpt:bundle-downloaded', payload)
  }

  function publishBundleDownloadError(message, filename = '', cacheKey = '') {
    console.error(`[chatgpt-bundle-download] ${message}${filename ? ` file=${filename}` : ''}${cacheKey ? ` key=${cacheKey}` : ''}`)
    const requestId = wharnessBundleRequestIdFromFilename(filename) || expectedChatGPTBundles.get(cacheKey)?.requestId || ''
    sendToChatGPTKey(cacheKey, 'wharness:chatgpt:bundle-download-error', { message, filename, cacheKey, requestId })
  }

  return { publishPlanDownload, publishPlanDownloadError, publishBundleDownload, publishBundleDownloadError }
}
