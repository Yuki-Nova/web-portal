/**
 * useDraft.js — 草稿自动保存（含格式变体 formatIndex）
 */

import { ref, watch } from 'vue'

const STORAGE_KEY = 'poetry-draft:v1'
const SAVE_DEBOUNCE = 400

export function useDraft({ text, patternId, rhymeBook, formatIndex, enabled = true }) {
  const restored = ref(false)
  const hasDraft = ref(false)
  const savedAt = ref(null)
  let pendingTimer = null

  function load() {
    if (!enabled) return null
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return null
      const draft = JSON.parse(raw)
      if (typeof draft.text !== 'string' || !draft.text.trim()) return null
      return draft
    } catch (err) {
      console.warn('[useDraft] 读取草稿失败:', err)
      return null
    }
  }

  function scheduleSave() {
    if (!enabled) return
    const t = setTimeout(() => {
      try {
        if (!text.value || !text.value.trim()) {
          localStorage.removeItem(STORAGE_KEY)
          hasDraft.value = false
          return
        }
        const draft = {
          text: text.value,
          patternId: patternId.value,
          rhymeBook: rhymeBook.value || null,
          formatIndex: typeof formatIndex?.value === 'number' ? formatIndex.value : 0,
          savedAt: Date.now()
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
        hasDraft.value = true
        savedAt.value = draft.savedAt
      } catch (err) {
        console.warn('[useDraft] 保存草稿失败:', err)
      }
    }, SAVE_DEBOUNCE)
    pendingTimer = t
  }

  const deps = formatIndex ? [text, patternId, rhymeBook, formatIndex] : [text, patternId, rhymeBook]
  watch(deps, () => {
    if (pendingTimer) clearTimeout(pendingTimer)
    scheduleSave()
  })

  function clear() {
    if (pendingTimer) clearTimeout(pendingTimer)
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch (err) {
      console.warn('[useDraft] 清除草稿失败:', err)
    }
    hasDraft.value = false
    savedAt.value = null
    restored.value = false
  }

  return { load, clear, hasDraft, restored, savedAt }
}
