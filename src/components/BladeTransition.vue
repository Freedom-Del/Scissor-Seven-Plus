<script setup>
defineProps({ reduced: Boolean })
</script>
<template>
  <Transition :name="reduced ? '' : 'blade-route'"><slot /></Transition>
</template>
