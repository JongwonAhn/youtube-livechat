import { createRouter, createWebHistory } from 'vue-router'
import LiveChatMonitor from '@/views/LiveChatMonitor.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: LiveChatMonitor,
    },
  ],
})

export default router
