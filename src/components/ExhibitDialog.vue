<script setup>
defineOptions({ inheritAttrs: false })
import { inject, onBeforeUnmount, onMounted, ref } from 'vue'
defineProps({ title: String })
const emit = defineEmits(['close'])
const dialog = ref(null)
const scrollLock = inject('scrollLock')
onMounted(() => {
  dialog.value.showModal()
  scrollLock.lock()
})
onBeforeUnmount(() => {
  dialog.value.close()
  scrollLock.unlock()
})
</script>

<template>
  <Teleport to="body">
    <dialog v-bind="$attrs" ref="dialog" class="exhibit-dialog" :aria-label="title" data-lenis-prevent @cancel.prevent="emit('close')">
      <header><h2>{{ title }}</h2><button autofocus type="button" @click="emit('close')">关闭</button></header>
      <slot />
    </dialog>
  </Teleport>
</template>
