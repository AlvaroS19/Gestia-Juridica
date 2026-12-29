import { ref, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'

export function useSearchQuery(): Ref<string> {
  const route = useRoute()
  const search = ref(typeof route.query.q === 'string' ? route.query.q : '')

  watch(
    () => route.query.q,
    (q) => {
      const nuevo = typeof q === 'string' ? q : ''
      if (nuevo !== search.value) search.value = nuevo
    },
  )

  return search
}
