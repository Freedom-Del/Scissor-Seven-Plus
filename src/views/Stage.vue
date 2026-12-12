<script setup>
import { inject } from 'vue'
import WeaponScene from '../components/WeaponScene.vue'
import SectionHeading from '../components/SectionHeading.vue'
defineProps({ reduced: Boolean, quality: String })
const { automatic } = inject('tour')
</script>

<template>
    <section id="weapon" class="weapon-section" aria-labelledby="weapon-title" tabindex="-1">
      <div class="shell">
        <SectionHeading title="魔刀千刃" description="同一把刀，完整与离散的轮廓截然不同。转到侧面再拉动碎裂滑杆，可以看清碎片之间的深度。本站概念模型。" id="weapon-title" />
        <WeaponScene :presenting="automatic" :reduced="reduced" :quality="quality" />
        <div class="weapon-guide" aria-label="展厅操作建议">
          <p><strong>观察轮廓</strong> 拖动刀身或用旋转按钮，从侧面看刀刃厚度。</p>
          <p><strong>比较结构</strong> 把滑杆拉到一半，观察碎片与刀柄之间的距离。</p>
          <p><strong>观看重组</strong> 播放觉醒演出，或者手动碎裂再重组。</p>
        </div>
      </div>
    </section>
</template>
