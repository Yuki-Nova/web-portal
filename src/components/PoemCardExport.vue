<template>
  <div class="mt-6">
    <button
      v-if="!isOpen"
      type="button"
      class="wenku-btn wenku-btn-secondary text-xs"
      @click="isOpen = true"
    >
      导出诗笺
    </button>

    <div v-else class="max-w-md pt-2">
      <PoemCardPanel
        :title="title"
        :groups="groups"
        :date="date"
        :tags="tags"
      >
        <template #actions>
          <button
            type="button"
            class="wenku-btn wenku-btn-ghost text-xs"
            @click="isOpen = false"
          >
            收起
          </button>
        </template>
      </PoemCardPanel>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import PoemCardPanel from './PoemCardPanel.vue';

defineProps({
  title: { type: String, default: '' },
  groups: { type: Array, default: () => [] },
  date: { type: String, default: '' },
  tags: { type: Array, default: () => [] },
});

const isOpen = ref(false);
</script>
