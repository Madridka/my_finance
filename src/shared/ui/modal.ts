import type { DialogPassThroughOptions } from 'primevue/dialog'
import './modal.css'

export const dialogPt: DialogPassThroughOptions = {
  mask: { class: 'finance-modal-mask' },
  root: { class: 'finance-modal' },
  header: { class: 'finance-modal__header' },
  title: { class: 'finance-modal__title' },
  headerActions: { class: 'finance-modal__actions' },
  pcCloseButton: { root: { class: 'finance-modal__close', 'aria-label': 'Закрыть' } },
  content: { class: 'finance-modal__content' },
  footer: { class: 'finance-modal__footer' },
}
