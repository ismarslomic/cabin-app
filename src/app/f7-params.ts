import type { Framework7Parameters } from 'framework7/types'
import { routes } from '@/app/routes.ts'

export const f7params: Framework7Parameters = {
  name: 'Slomic Smarthytte',
  // Always iOS: the app should look like a native iOS app (Liquid Glass) on every device.
  theme: 'ios',
  darkMode: 'auto',
  routes,
  on: {
    // A link that was clicked keeps keyboard focus (desktop browsers). Framework7 then sets
    // `aria-hidden` on the page it leaves, and the browser logs "Blocked aria-hidden on an element
    // because its descendant retained focus" (the focus would stay on a page that is hidden from
    // assistive technology). Taking the focus off before the page goes avoids it, for every page.
    pageBeforeOut() {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    },
  },
  // Framework7 has no locale files: built-in texts are set per component.
  dialog: {
    buttonOk: 'OK',
    buttonCancel: 'Avbryt',
  },
}
