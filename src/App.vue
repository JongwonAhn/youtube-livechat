<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <div id="app-wrapper">
    <RouterView />
  </div>
</template>

<style>
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
body {
  font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif;
  background: #f5f7fa;
}
#app-wrapper {
  height: 100vh;
  overflow: hidden;
}
</style>
