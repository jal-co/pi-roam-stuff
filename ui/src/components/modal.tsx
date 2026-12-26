// A dialog shown while it is mounted, as one of the page's sheets: Back closes it and keeps the page, and
// the focus goes back to what opened it.
import { useSheet } from "@earendil-works/pi-roam/v1/web"
import * as React from "react"
import { Dialog } from "@/components/ui/dialog"

export function Modal({
  onClose,
  busy = false,
  children,
}: {
  readonly onClose: () => void
  /** Escape and a click outside wait for what is under way; Back can't. */
  readonly busy?: boolean
  readonly children: React.ReactNode
}) {
  const sheet = useSheet()
  const close = React.useRef<(() => void) | undefined>(undefined)
  React.useEffect(() => {
    // Unset once it is gone: its sheet ends after that, when another dialog may stand in its place.
    close.current = onClose
    return () => {
      close.current = undefined
    }
  }, [onClose])
  // Radix gives the focus back to a dialog's own trigger, and this one has none.
  const [opener] = React.useState(() => document.activeElement)
  React.useEffect(
    () => () => {
      setTimeout(() => {
        // Only where nothing else took it: another dialog, a page it led to.
        if (opener instanceof HTMLElement && opener !== document.body && document.activeElement?.contains(opener)) opener.focus()
      })
    },
    [opener]
  )
  const { open } = sheet
  React.useEffect(() => open("modal", { ended: () => close.current?.() }), [open])
  return (
    <Dialog open={sheet.isOpen("modal")} onOpenChange={(next: boolean) => next || busy || sheet.close()}>
      {children}
    </Dialog>
  )
}
