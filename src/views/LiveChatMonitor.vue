<script setup lang="ts">
import { ref, watch, nextTick, computed } from 'vue'
import { ElMessage } from 'element-plus'
import * as XLSX from 'xlsx'
import { useLiveChatStore } from '@/stores/liveChatStore'

const store = useLiveChatStore()
const tableRef = ref<HTMLElement | null>(null)

// 새 메시지 수신 시 테이블 최하단 스크롤
watch(
  () => store.messages.length,
  async () => {
    await nextTick()
    const tableBody = tableRef.value?.querySelector('.el-scrollbar__wrap')
    if (tableBody) {
      tableBody.scrollTop = tableBody.scrollHeight
    }
  },
)

async function handleStart() {
  await store.startMonitoring()
  if (store.isMonitoring) {
    ElMessage.success('모니터링을 시작했습니다.')
  }
}

function handleStop() {
  store.stopMonitoring()
  ElMessage.info('모니터링을 종료했습니다.')
}

function handleClear() {
  store.clearMessages()
  ElMessage.info('데이터를 초기화했습니다.')
}

function downloadExcel() {
  if (store.messages.length === 0) {
    ElMessage.warning('다운로드할 데이터가 없습니다.')
    return
  }
  const exportData = store.messages.map((m, i) => ({
    번호: i + 1,
    작성자: m.author,
    '채팅 내용': m.message,
    시간: m.publishedAt,
    역할: m.isOwner ? '방송주' : m.isModerator ? '모더레이터' : '일반',
  }))
  const ws = XLSX.utils.json_to_sheet(exportData)
  // 열 너비 설정
  ws['!cols'] = [
    { wch: 6 },
    { wch: 20 },
    { wch: 60 },
    { wch: 12 },
    { wch: 10 },
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '라이브 채팅')
  const now = new Date().toISOString().slice(0, 19).replace(/:/g, '-')
  XLSX.writeFile(wb, `live_chat_${now}.xlsx`)
  ElMessage.success('엑셀 파일이 다운로드되었습니다.')
}

const quotaColor = computed(() => {
  if (store.quotaPercent >= 90) return '#f56c6c'
  if (store.quotaPercent >= 70) return '#e6a23c'
  return '#67c23a'
})

// 행 스타일 지정 (방송주: 노란 배경, 모더레이터: 파란 배경)
function rowClassName({ row }: { row: { isOwner: boolean; isModerator: boolean } }) {
  if (row.isOwner) return 'row-owner'
  if (row.isModerator) return 'row-moderator'
  return ''
}
</script>

<template>
  <div class="monitor-container">
    <!-- 헤더 -->
    <div class="monitor-header">
      <h2 class="title">YouTube 라이브 채팅 키워드 모니터링</h2>
    </div>

    <!-- 입력 영역 -->
    <el-card class="input-card" shadow="never">
      <div class="input-row api-row">
        <el-input
          v-model="store.apiKey"
          placeholder="YouTube Data API 키를 입력하세요 (자동 저장됩니다)"
          clearable
          :disabled="store.isMonitoring"
          show-password
          class="api-input"
        >
          <template #prefix>
            <el-icon><Key /></el-icon>
          </template>
        </el-input>
      </div>
      <div class="input-row">
        <el-input
          v-model="store.youtubeUrl"
          placeholder="YouTube 라이브 URL을 입력하세요 (예: https://www.youtube.com/watch?v=xxxxx)"
          clearable
          :disabled="store.isMonitoring"
          class="url-input"
        >
          <template #prefix>
            <el-icon><VideoPlay /></el-icon>
          </template>
        </el-input>
        <el-input
          v-model="store.keyword"
          placeholder="검색 키워드"
          clearable
          :disabled="store.isMonitoring"
          class="keyword-input"
          @keyup.enter="handleStart"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <div class="interval-wrap">
          <span class="interval-label">갱신 주기</span>
          <el-input-number
            v-model="store.pollingInterval"
            :min="5"
            :max="300"
            :step="5"
            :disabled="store.isMonitoring"
            class="interval-input"
          />
          <span class="interval-label">초</span>
        </div>
        <el-button
          type="primary"
          :disabled="store.isMonitoring"
          :loading="store.isLoading && !store.isMonitoring"
          @click="handleStart"
        >
          <el-icon><CaretRight /></el-icon>
          모니터링 시작
        </el-button>
        <el-button
          type="danger"
          :disabled="!store.isMonitoring"
          @click="handleStop"
        >
          <el-icon><SwitchButton /></el-icon>
          종료
        </el-button>
        <el-button
          type="warning"
          :disabled="store.messages.length === 0"
          @click="handleClear"
        >
          <el-icon><Delete /></el-icon>
          초기화
        </el-button>
        <el-button
          type="success"
          :disabled="store.messages.length === 0"
          @click="downloadExcel"
        >
          <el-icon><Download /></el-icon>
          엑셀 다운로드
        </el-button>
      </div>
    </el-card>

    <!-- 상태 표시 -->
    <div class="status-row">
      <el-tag v-if="store.isMonitoring" type="success" effect="dark" size="large">
        <el-icon class="is-loading"><Loading /></el-icon>
        모니터링 중
      </el-tag>
      <el-tag v-if="store.isMonitoring" type="warning" size="large" class="countdown-tag">
        <el-icon><Timer /></el-icon>
        다음 갱신까지 {{ store.countdown }}초
      </el-tag>
      <el-tag v-else type="info" size="large">대기 중</el-tag>
      <el-tag type="primary" size="large" class="count-tag">
        총 {{ store.messages.length }}건
      </el-tag>
      <div class="quota-wrap">
        <span class="quota-label">
          추정 API 사용량: <strong>{{ store.quotaUsed.toLocaleString() }}</strong> / {{ store.QUOTA_DAILY_LIMIT.toLocaleString() }} units
        </span>
        <el-progress
          :percentage="store.quotaPercent"
          :color="quotaColor"
          :stroke-width="8"
          class="quota-progress"
          :show-text="false"
        />
      </div>
      <el-alert
        v-if="store.errorMessage"
        :title="store.errorMessage"
        type="error"
        show-icon
        :closable="false"
        class="error-alert"
      />
    </div>

    <!-- 채팅 그리드 -->
    <div ref="tableRef" class="table-wrapper">
      <el-table
        :data="store.messages"
        stripe
        border
        height="100%"
        :row-class-name="rowClassName"
        empty-text="수집된 채팅 내용이 없습니다."
      >
        <el-table-column type="index" label="번호" width="65" align="center" />
        <el-table-column label="작성자" width="180">
          <template #default="{ row }">
            <div class="author-cell">
              <el-avatar :src="row.profileImageUrl" :size="30">
                {{ row.author.charAt(0) }}
              </el-avatar>
              <span class="author-name">{{ row.author }}</span>
              <el-tag v-if="row.isOwner" type="warning" size="small" effect="dark">방송주</el-tag>
              <el-tag v-else-if="row.isModerator" type="primary" size="small" effect="dark">
                모더
              </el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="채팅 내용" min-width="300" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="message-text">{{ row.message }}</span>
          </template>
        </el-table-column>
        <el-table-column label="시간" prop="publishedAt" width="110" align="center" />
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.monitor-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  padding: 16px;
  gap: 12px;
}

.monitor-header {
  display: flex;
  align-items: center;
}

.title {
  font-size: 20px;
  font-weight: 700;
  color: #303133;
}

.input-card {
  flex-shrink: 0;
}

.input-card :deep(.el-card__body) {
  padding: 12px;
}

.input-row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}

.api-row {
  margin-bottom: 8px;
}

.api-input {
  width: 100%;
}

.url-input {
  flex: 3;
  min-width: 280px;
}

.keyword-input {
  flex: 1;
  min-width: 160px;
}

.interval-wrap {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.interval-label {
  font-size: 13px;
  color: #606266;
  white-space: nowrap;
}

.interval-input {
  width: 110px;
}

.status-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  flex-wrap: wrap;
}

.count-tag {
  margin-left: 4px;
}

.error-alert {
  flex: 1;
  min-width: 200px;
  padding: 6px 12px;
}

.quota-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 220px;
}

.quota-label {
  font-size: 12px;
  color: #606266;
}

.quota-progress {
  width: 100%;
}

.table-wrapper {
  flex: 1;
  overflow: hidden;
  min-height: 0;
}

.author-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.author-name {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 80px;
}

.message-text {
  font-size: 14px;
  line-height: 1.5;
}
</style>

<style>
/* 방송주 행 강조 */
.el-table .row-owner {
  background-color: #fdf6ec !important;
}
/* 모더레이터 행 강조 */
.el-table .row-moderator {
  background-color: #ecf5ff !important;
}
</style>
