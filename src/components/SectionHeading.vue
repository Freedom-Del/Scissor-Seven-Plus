<script setup>
defineProps({ number: String, label: String, title: String, accent: String, description: String, id: String })
</script>

<template>
  <div class="section-heading">
    <span class="eyebrow">{{ number }} / {{ label }}</span>
    <h2 :id="id">{{ title }}<span v-if="accent">{{ accent }}</span></h2>
    <p>{{ description }}</p>
  </div>
</template>
