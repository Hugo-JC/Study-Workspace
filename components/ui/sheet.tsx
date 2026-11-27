"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface SheetContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  titleId: string
  descriptionId: string
  hasDescription: boolean
  setHasDescription: (has: boolean) => void
}

const SheetContext = React.createContext<SheetContextValue | null>(null)

function useSheetContext(component: string) {
  const ctx = React.useContext(SheetContext)
  if (!ctx) {
    throw new Error(`${component} must be used within <Sheet>`)
  }
  return ctx
}

interface SheetProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
}

function Sheet({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
}: SheetProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const [hasDescription, setHasDescription] = React.useState(false)
  const isControlled = openProp !== undefined
  const open = isControlled ? openProp : uncontrolledOpen
  const titleId = React.useId()
  const descriptionId = React.useId()

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next)
      }
      onOpenChange?.(next)
    },
    [isControlled, onOpenChange]
  )

  const value = React.useMemo<SheetContextValue>(
    () => ({
      open,
      setOpen,
      titleId,
      descriptionId,
      hasDescription,
      setHasDescription,
    }),
    [open, setOpen, titleId, descriptionId, hasDescription]
  )

  return <SheetContext.Provider value={value}>{children}</SheetContext.Provider>
}

type RenderableTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  render?: React.ReactElement<Record<string, unknown>>
}

function SheetTrigger({
  render,
  onClick,
  children,
  ...props
}: RenderableTriggerProps) {
  const { setOpen } = useSheetContext("SheetTrigger")

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e)
    if (!e.defaultPrevented) {
      setOpen(true)
    }
  }

  if (render && React.isValidElement(render)) {
    const existingOnClick = render.props.onClick as
      | ((e: React.MouseEvent<HTMLButtonElement>) => void)
      | undefined
    return React.cloneElement(render, {
      ...props,
      "data-slot": "sheet-trigger",
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        existingOnClick?.(e)
        handleClick(e)
      },
      children: render.props.children ?? children,
    })
  }

  return (
    <button
      type="button"
      data-slot="sheet-trigger"
      onClick={handleClick}
      {...props}
    >
      {children}
    </button>
  )
}

function SheetClose({
  render,
  onClick,
  children,
  ...props
}: RenderableTriggerProps) {
  const { setOpen } = useSheetContext("SheetClose")

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e)
    if (!e.defaultPrevented) {
      setOpen(false)
    }
  }

  if (render && React.isValidElement(render)) {
    const existingOnClick = render.props.onClick as
      | ((e: React.MouseEvent<HTMLButtonElement>) => void)
      | undefined
    return React.cloneElement(render, {
      ...props,
      "data-slot": "sheet-close",
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        existingOnClick?.(e)
        handleClick(e)
      },
      children: render.props.children ?? children,
    })
  }

  return (
    <button
      type="button"
      data-slot="sheet-close"
      onClick={handleClick}
      {...props}
    >
      {children}
    </button>
  )
}

function SheetPortal({ children }: { children?: React.ReactNode }) {
  const { open } = useSheetContext("SheetPortal")
  if (!open || typeof document === "undefined") {
    return null
  }
  return createPortal(children, document.body)
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-overlay"
      aria-hidden="true"
      className={cn(
        "fixed inset-0 z-50 bg-black/45 transition-opacity duration-200 supports-backdrop-filter:backdrop-blur-xs animate-in fade-in-0",
        className
      )}
      {...props}
    />
  )
}

function getResponsiveVisibilityClasses(className?: string): string {
  if (!className) return ""
  return className
    .split(/\s+/)
    .filter((token) => /^(sm|md|lg|xl|2xl)?:?hidden$/.test(token))
    .join(" ")
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
}) {
  const { open, setOpen, titleId, descriptionId, hasDescription } =
    useSheetContext("SheetContent")
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const popupRef = React.useRef<HTMLDivElement | null>(null)
  const backdropPressedRef = React.useRef(false)
  const visibilityClasses = getResponsiveVisibilityClasses(className)

  React.useEffect(() => {
    if (!open) return

    const container = containerRef.current
    const isVisible =
      container !== null &&
      window.getComputedStyle(container).display !== "none"

    if (!isVisible) return

    const previousOverflow = document.body.style.overflow
    const previousFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    document.body.style.overflow = "hidden"

    const focusTimer = window.setTimeout(() => {
      const popup = popupRef.current
      if (popup && !popup.contains(document.activeElement)) {
        popup.focus()
      }
    }, 0)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault()
        setOpen(false)
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener("keydown", onKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocused && previousFocused.isConnected) {
        previousFocused.focus()
      }
    }
  }, [open, setOpen])

  const sideClasses: Record<"top" | "right" | "bottom" | "left", string> = {
    bottom:
      "inset-x-0 bottom-0 h-auto slide-in-from-bottom-10",
    left:
      "inset-y-0 left-0 h-full w-[85vw] max-w-[300px] slide-in-from-left-10",
    right:
      "inset-y-0 right-0 h-full w-full max-w-[420px] slide-in-from-right-10",
    top:
      "inset-x-0 top-0 h-auto slide-in-from-top-10",
  }

  return (
    <SheetPortal>
      <div ref={containerRef} className={visibilityClasses || undefined}>
        <SheetOverlay
          onMouseDown={(e) => {
            backdropPressedRef.current = e.target === e.currentTarget
          }}
          onClick={(e) => {
            if (backdropPressedRef.current && e.target === e.currentTarget) {
              setOpen(false)
            }
            backdropPressedRef.current = false
          }}
        />
        <div
          ref={popupRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={hasDescription ? descriptionId : undefined}
          tabIndex={-1}
          data-slot="sheet-content"
          data-side={side}
          className={cn(
            "surface-float fixed z-50 flex flex-col bg-popover bg-clip-padding text-sm text-popover-foreground outline-none transition duration-200 ease-out animate-in fade-in-0",
            sideClasses[side],
            className
          )}
          {...props}
        >
          {children}
          {showCloseButton && (
            <SheetClose
              render={
                <Button
                  variant="ghost"
                  className="absolute top-3.5 right-3.5"
                  size="icon-sm"
                />
              }
            >
              <XIcon />
              <span className="sr-only">Fechar</span>
            </SheetClose>
          )}
        </div>
      </div>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1 p-5", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-5", className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: React.ComponentProps<"h2">) {
  const { titleId } = useSheetContext("SheetTitle")
  return (
    <h2
      id={titleId}
      data-slot="sheet-title"
      className={cn(
        "font-heading text-base font-semibold text-foreground",
        className
      )}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  const { descriptionId, setHasDescription } =
    useSheetContext("SheetDescription")

  React.useEffect(() => {
    setHasDescription(true)
    return () => setHasDescription(false)
  }, [setHasDescription])

  return (
    <p
      id={descriptionId}
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
