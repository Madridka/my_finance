import interact from 'interactjs'
import { onBeforeUnmount, onMounted, shallowRef } from 'vue'

interface Point { x: number; y: number }
interface Gesture extends Point {
  key: string
  element: HTMLElement
  pointerId: number
  pointerType: string
}
interface DragPointer {
  currentTarget: EventTarget | null
  clientX: number
  clientY: number
  pointerId?: number
  pointerType?: string
  button?: number
  originalEvent?: Event
}

const grabSelector = '[data-finance-grab]'
const dropSelector = '[data-finance-drop]'

export function useFinanceDrag(
  canStart: (key: string) => boolean,
  canDrop: (source: string, target: string) => boolean,
  onDrop: (source: string, target: string) => void,
) {
  const active = shallowRef<{ key: string; point: Point; target?: string }>()
  let pending: Gesture | undefined
  let frame = 0
  let interactable: ReturnType<typeof interact> | undefined
  let suppressedClick: { element: HTMLElement; until: number } | undefined

  function targetAt(point: Point) {
    let node = document.elementFromPoint(point.x, point.y)?.closest<HTMLElement>(dropSelector) ?? null
    while (node) {
      const key = node.dataset.financeDrop
      if (key && active.value && canDrop(active.value.key, key)) return key
      node = node.parentElement?.closest<HTMLElement>(dropSelector) ?? null
    }
    return undefined
  }

  function update(point: Point) {
    if (active.value) active.value = { ...active.value, point, target: targetAt(point) }
  }

  function scrollAtEdge() {
    const state = active.value
    if (!state) return
    const edge = 90
    const top = state.point.y
    const bottom = window.innerHeight - state.point.y
    const speed = top < edge ? -Math.ceil((edge - top) / 5) : bottom < edge ? Math.ceil((edge - bottom) / 5) : 0
    if (speed) {
      window.scrollBy(0, speed)
      const target = targetAt(state.point)
      if (state.target !== target) active.value = { ...state, target }
    }
    frame = window.requestAnimationFrame(scrollAtEdge)
  }

  function activate(point: Point) {
    if (!pending || active.value || !canStart(pending.key)) return
    active.value = { key: pending.key, point }
    document.documentElement.classList.add('drag-active')
    frame = window.requestAnimationFrame(scrollAtEdge)
  }

  function pointerDown(event: DragPointer) {
    if (active.value || pending || (event.button !== undefined && event.button > 0)) return
    const element = event.currentTarget
    if (!(element instanceof HTMLElement)) return
    const key = element.dataset.financeGrab
    if (!key || !canStart(key)) return
    const pointerType = event.pointerType ?? (event.originalEvent?.type.startsWith('touch') ? 'touch' : 'mouse')
    pending = { key, element, pointerId: event.pointerId ?? -1, pointerType, x: event.clientX, y: event.clientY }
  }

  function hold(event: DragPointer) {
    if (pending?.pointerType === 'touch' && pending.pointerId === (event.pointerId ?? -1)) {
      activate({ x: event.clientX, y: event.clientY })
    }
  }

  function isCurrentPointer(event: PointerEvent) {
    return !!pending && (pending.pointerId === -1 || pending.pointerId === event.pointerId)
  }

  function pointerMove(event: PointerEvent) {
    if (!pending || !isCurrentPointer(event)) return
    const point = { x: event.clientX, y: event.clientY }
    if (!active.value && Math.hypot(point.x - pending.x, point.y - pending.y) >= 6) {
      if (pending.pointerType === 'touch') pending = undefined
      else activate(point)
    }
    update(point)
  }

  function clear() {
    if (pending && active.value) suppressedClick = { element: pending.element, until: Date.now() + 450 }
    pending = undefined
    active.value = undefined
    window.cancelAnimationFrame(frame)
    document.documentElement.classList.remove('drag-active')
  }

  function pointerUp(event: PointerEvent) {
    if (!isCurrentPointer(event)) return
    const source = active.value?.key
    const target = source ? targetAt({ x: event.clientX, y: event.clientY }) : undefined
    clear()
    if (source && target) onDrop(source, target)
  }

  function pointerCancel(event: PointerEvent) {
    if (isCurrentPointer(event)) clear()
  }

  function preventTouchScroll(event: TouchEvent) {
    if (pending?.pointerType === 'touch' && active.value && event.cancelable) event.preventDefault()
  }

  function preventClick(event: MouseEvent) {
    if (event.detail === 0 || !suppressedClick || Date.now() > suppressedClick.until) return
    if (event.target instanceof Node && suppressedClick.element.contains(event.target)) {
      event.preventDefault()
      event.stopImmediatePropagation()
      suppressedClick = undefined
    }
  }

  function preventMenu(event: MouseEvent) {
    if (active.value || (pending?.pointerType === 'touch' && event.target instanceof Node && pending.element.contains(event.target))) {
      event.preventDefault()
    }
  }

  function escape(event: KeyboardEvent) {
    if (event.key === 'Escape' && pending) {
      event.preventDefault()
      clear()
    }
  }

  onMounted(() => {
    interactable = interact(grabSelector).preventDefault('never').pointerEvents({ holdDuration: 380 })
    interactable.on('down', pointerDown).on('hold', hold)
    window.addEventListener('pointermove', pointerMove, true)
    window.addEventListener('pointerup', pointerUp, true)
    window.addEventListener('pointercancel', pointerCancel, true)
    window.addEventListener('touchmove', preventTouchScroll, { capture: true, passive: false })
    window.addEventListener('click', preventClick, true)
    window.addEventListener('contextmenu', preventMenu, true)
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', clear)
  })

  onBeforeUnmount(() => {
    interactable?.off('down', pointerDown).off('hold', hold)
    interactable?.unset()
    window.removeEventListener('pointermove', pointerMove, true)
    window.removeEventListener('pointerup', pointerUp, true)
    window.removeEventListener('pointercancel', pointerCancel, true)
    window.removeEventListener('touchmove', preventTouchScroll, true)
    window.removeEventListener('click', preventClick, true)
    window.removeEventListener('contextmenu', preventMenu, true)
    window.removeEventListener('keydown', escape)
    window.removeEventListener('blur', clear)
    clear()
  })

  return { active, cancel: clear }
}
