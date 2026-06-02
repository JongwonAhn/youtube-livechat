import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type { ChatMessage } from '@/types/youtube'
import {
  extractVideoId,
  getLiveChatId,
  fetchLiveChatMessages,
  formatChatMessages,
} from '@/api/youtube'

export const useLiveChatStore = defineStore('liveChat', () => {
  const apiKey = ref(localStorage.getItem('yt_api_key') ?? '')
  const youtubeUrl = ref('')
  const keyword = ref('')
  const liveChatId = ref('')
  const isMonitoring = ref(false)
  const isLoading = ref(false)
  const errorMessage = ref('')
  const nextPageToken = ref<string | undefined>(undefined)
  const pollingTimer = ref<ReturnType<typeof setInterval> | null>(null)

  // 중복 제거용 Map (id → ChatMessage)
  const messageMap = ref<Map<string, ChatMessage>>(new Map())
  // 시간순 정렬된 표시용 배열
  const messages = computed(() =>
    [...messageMap.value.values()].sort((a, b) =>
      a.publishedAtRaw.localeCompare(b.publishedAtRaw),
    ),
  )

  const pollingInterval = ref(10)
  const countdown = ref(0)
  const countdownTimer = ref<ReturnType<typeof setInterval> | null>(null)

  const QUOTA_DAILY_LIMIT = 10_000
  const QUOTA_VIDEOS_LIST = 1
  const QUOTA_CHAT_MESSAGES = 5
  const quotaUsed = ref(0)
  const quotaPercent = computed(() => Math.min((quotaUsed.value / QUOTA_DAILY_LIMIT) * 100, 100))

  function startCountdown() {
    countdown.value = pollingInterval.value
    if (countdownTimer.value !== null) clearInterval(countdownTimer.value)
    countdownTimer.value = setInterval(() => {
      if (countdown.value > 0) countdown.value--
    }, 1000)
  }

  function stopCountdown() {
    if (countdownTimer.value !== null) {
      clearInterval(countdownTimer.value)
      countdownTimer.value = null
    }
    countdown.value = 0
  }

  async function pollMessages() {
    if (!liveChatId.value) return
    isLoading.value = true
    try {
      const response = await fetchLiveChatMessages(liveChatId.value, apiKey.value, nextPageToken.value)
      quotaUsed.value += QUOTA_CHAT_MESSAGES
      nextPageToken.value = response.nextPageToken
      const newMessages = formatChatMessages(response.items, keyword.value)
      const updatedMap = new Map(messageMap.value)
      for (const msg of newMessages) {
        updatedMap.set(msg.id, msg)
      }
      messageMap.value = updatedMap
      errorMessage.value = ''
    } catch (error) {
      if (error instanceof Error) {
        errorMessage.value = `데이터 수집 오류: ${error.message}`
      } else {
        errorMessage.value = '알 수 없는 오류가 발생했습니다.'
      }
    } finally {
      isLoading.value = false
    }
    if (isMonitoring.value) startCountdown()
  }

  async function startMonitoring() {
    if (!apiKey.value.trim()) {
      errorMessage.value = 'YouTube Data API 키를 입력해주세요.'
      return
    }
    if (!youtubeUrl.value.trim()) {
      errorMessage.value = 'YouTube 라이브 URL을 입력해주세요.'
      return
    }
    if (!keyword.value.trim()) {
      errorMessage.value = '검색할 키워드를 입력해주세요.'
      return
    }
    if (pollingInterval.value < 5) {
      errorMessage.value = '갱신 주기는 최소 5초 이상이어야 합니다.'
      return
    }
    localStorage.setItem('yt_api_key', apiKey.value.trim())

    const videoId = extractVideoId(youtubeUrl.value)
    if (!videoId) {
      errorMessage.value = '올바른 YouTube URL을 입력해주세요.'
      return
    }

    isLoading.value = true
    errorMessage.value = ''
    try {
      liveChatId.value = await getLiveChatId(videoId, apiKey.value)
      quotaUsed.value += QUOTA_VIDEOS_LIST
    } catch (error) {
      if (error instanceof Error) {
        errorMessage.value = error.message
      } else {
        errorMessage.value = '라이브 채팅 ID를 가져오는데 실패했습니다.'
      }
      isLoading.value = false
      return
    }

    messageMap.value = new Map()
    nextPageToken.value = undefined
    quotaUsed.value = 0
    isMonitoring.value = true

    await pollMessages()
    pollingTimer.value = setInterval(pollMessages, pollingInterval.value * 1000)
  }

  function stopMonitoring() {
    if (pollingTimer.value !== null) {
      clearInterval(pollingTimer.value)
      pollingTimer.value = null
    }
    stopCountdown()
    isMonitoring.value = false
    nextPageToken.value = undefined
  }

  function clearMessages() {
    messageMap.value = new Map()
  }

  return {
    apiKey,
    youtubeUrl,
    keyword,
    pollingInterval,
    countdown,
    quotaUsed,
    quotaPercent,
    QUOTA_DAILY_LIMIT,
    messages,
    isMonitoring,
    isLoading,
    errorMessage,
    startMonitoring,
    stopMonitoring,
    clearMessages,
  }
})
