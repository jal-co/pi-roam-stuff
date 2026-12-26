// A popover that closes when the page moves, and keeps keys from the view under it.
import { usePopup } from "@earendil-works/pi-roam/v1/web"
import * as React from "react"
import { Popover } from "@/components/ui/popover"

export function Popup(props: Omit<React.ComponentProps<typeof Popover>, "open" | "defaultOpen" | "onOpenChange">) {
  const { open, onOpenChange } = usePopup()
  return <Popover {...props} open={open} onOpenChange={onOpenChange} />
}
