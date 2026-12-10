<script setup>
defineProps({ name: { type: String, required: true } })

const paths = {
  previous: 'm15 18-6-6 6-6',
  next: 'm9 18 6-6-6-6',
  play: 'M8 5v14l11-7z',
  pause: 'M9 5H6v14h3z M18 5h-3v14h3z',
  expand: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
  bookmark: 'M6 4h12v16l-6-4-6 4z',
}
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path :d="paths[name]" />
  </svg>
</template>
