// YouTube Videos API 응답 타입
export interface YoutubeVideoListResponse {
  items: YoutubeVideoItem[]
}

export interface YoutubeVideoItem {
  liveStreamingDetails?: {
    activeLiveChatId?: string
  }
}

// YouTube LiveChatMessages API 응답 타입
export interface LiveChatMessagesResponse {
  nextPageToken: string
  pollingIntervalMillis: number
  items: LiveChatMessageItem[]
}

export interface LiveChatMessageItem {
  id: string
  snippet: {
    displayMessage: string
    publishedAt: string
    type: string
  }
  authorDetails: {
    displayName: string
    profileImageUrl: string
    channelId: string
    isChatOwner: boolean
    isChatSponsor: boolean
    isChatModerator: boolean
  }
}

// 앱 내부에서 사용하는 정제된 채팅 메시지 타입
export interface ChatMessage {
  id: string
  author: string
  profileImageUrl: string
  message: string
  publishedAt: string
  publishedAtRaw: string
  isModerator: boolean
  isOwner: boolean
}
