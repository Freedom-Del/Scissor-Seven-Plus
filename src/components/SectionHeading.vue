<script setup>
defineProps({ title: String, description: String, id: String })
</script>

<template>
  <div class="section-heading">
    <h2 :id="id">{{ title }}</h2>
    <p>{{ description }}</p>
  </div>
</template>
