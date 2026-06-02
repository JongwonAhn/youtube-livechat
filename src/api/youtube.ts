import axios from 'axios'
import type {
  YoutubeVideoListResponse,
  LiveChatMessagesResponse,
  LiveChatMessageItem,
  ChatMessage,
} from '@/types/youtube'

const BASE_URL = 'https://www.googleapis.com/youtube/v3'

// YouTube URL에서 videoId 추출
export function extractVideoId(url: string): string | null {
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /\/live\/([a-zA-Z0-9_-]{11})/,
    /\/shorts\/([a-zA-Z0-9_-]{11})/,
  ]
  for (const pattern of patterns) {
    const match = url.match(pattern)
    if (match?.[1]) return match[1]
  }
  return null
}

// videoId로 liveChatId 조회
export async function getLiveChatId(videoId: string, apiKey: string): Promise<string> {
  const response = await axios.get<YoutubeVideoListResponse>(`${BASE_URL}/videos`, {
    params: {
      part: 'liveStreamingDetails',
      id: videoId,
      key: apiKey,
    },
  })
  const item = response.data.items[0]
  const liveChatId = item?.liveStreamingDetails?.activeLiveChatId
  if (!liveChatId) {
    throw new Error('활성화된 라이브 채팅을 찾을 수 없습니다. URL이 현재 진행 중인 라이브인지 확인해주세요.')
  }
  return liveChatId
}

// 라이브 채팅 메시지 목록 조회
export async function fetchLiveChatMessages(
  liveChatId: string,
  apiKey: string,
  pageToken?: string,
): Promise<LiveChatMessagesResponse> {
  const response = await axios.get<LiveChatMessagesResponse>(`${BASE_URL}/liveChat/messages`, {
    params: {
      part: 'snippet,authorDetails',
      liveChatId,
      key: apiKey,
      ...(pageToken ? { pageToken } : {}),
    },
  })
  return response.data
}

// API 응답을 앱 내부 타입으로 변환 + 키워드 필터링
export function formatChatMessages(items: LiveChatMessageItem[], keyword: string): ChatMessage[] {
  const lowerKeyword = keyword.toLowerCase()
  return items
    .filter(
      (item) =>
        item.snippet.type === 'textMessageEvent' &&
        item.snippet.displayMessage.toLowerCase().includes(lowerKeyword),
    )
    .map((item) => ({
      id: item.id,
      author: item.authorDetails.displayName,
      profileImageUrl: item.authorDetails.profileImageUrl,
      message: item.snippet.displayMessage,
      publishedAt: new Date(item.snippet.publishedAt).toLocaleTimeString('ko-KR'),
      publishedAtRaw: item.snippet.publishedAt,
      isModerator: item.authorDetails.isChatModerator,
      isOwner: item.authorDetails.isChatOwner,
    }))
}
