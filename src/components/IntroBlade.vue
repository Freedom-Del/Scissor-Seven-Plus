<template>
  <div class="intro-blade" role="presentation">
    <span class="intro-blade-panel intro-blade-left" aria-hidden="true"></span>
    <span class="intro-blade-panel intro-blade-right" aria-hidden="true"></span>
    <span class="intro-blade-seal" aria-hidden="true">七</span>
    <button type="button" @click="$emit('finish')">跳过开场 ↗</button>
  </div>
</template>
