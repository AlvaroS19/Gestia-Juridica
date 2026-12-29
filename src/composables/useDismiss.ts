import { onBeforeUnmount, onMounted, type Ref } from 'vue'

export function useClickOutside(target: Ref<HTMLElement | null>, onOutside: () => void): void {
  function handlePointerDown(event: PointerEvent): void {
    const elemento = target.value
    if (elemento && event.target instanceof Node && !elemento.contains(event.target)) {
      onOutside()
    }
  }

  onMounted(() => document.addEventListener('pointerdown', handlePointerDown))
  onBeforeUnmount(() => document.removeEventListener('pointerdown', handlePointerDown))
}

export function useEscape(onEscape: () => void): void {
  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') onEscape()
  }

  onMounted(() => document.addEventListener('keydown', handleKeydown))
  onBeforeUnmount(() => document.removeEventListener('keydown', handleKeydown))
}
