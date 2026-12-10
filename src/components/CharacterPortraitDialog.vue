<script setup>
import { inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { assetUrl } from '../utils/assetUrl.js'

defineProps({ person: { type: Object, required: true } })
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
    <dialog ref="dialog" class="portrait-dialog" aria-labelledby="portrait-title" @cancel.prevent="emit('close')">
      <button type="button" class="portrait-close" autofocus @click="emit('close')">退出全屏</button>
      <div class="portrait-layout">
        <div class="portrait-art">
          <img :src="assetUrl(person.image)" :alt="`${person.name} 的原站人物图`" />
        </div>
        <div class="portrait-copy">
          <h2 id="portrait-title">{{ person.name }}</h2>
          <p>{{ person.archiveLead }}</p>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>
