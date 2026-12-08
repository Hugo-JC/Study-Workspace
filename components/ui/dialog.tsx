"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface DialogContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  titleId: string
  descriptionId: string
  hasDescription: boolean
  setHasDescription: (has: boolean) => void
}

const DialogContext = React.createContext<DialogContextValue | null>(null)

function useDialogContext(component: string) {
  const ctx = React.useContext(DialogContext)
  if (!ctx) {
    throw new Error(`${component} must be used within <Dialog>`)
  }
  return ctx
}

interface DialogProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
}

function Dialog({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
}: DialogProps) {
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

  const value = React.useMemo<DialogContextValue>(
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

  return (
    <DialogContext.Provider value={value}>{children}</DialogContext.Provider>
  )
}

type RenderableTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  render?: React.ReactElement<Record<string, unknown>>
}

function DialogTrigger({
  render,
  onClick,
  children,
  ...props
}: RenderableTriggerProps) {
  const { setOpen } = useDialogContext("DialogTrigger")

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
      "data-slot": "dialog-trigger",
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
      data-slot="dialog-trigger"
      onClick={handleClick}
      {...props}
    >
      {children}
    </button>
  )
}

function DialogPortal({ children }: { children?: React.ReactNode }) {
  const { open } = useDialogContext("DialogPortal")
  if (!open || typeof document === "undefined") {
    return null
  }
  return createPortal(children, document.body)
}

function DialogClose({
  render,
  onClick,
  children,
  ...props
}: RenderableTriggerProps) {
  const { setOpen } = useDialogContext("DialogClose")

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
      "data-slot": "dialog-close",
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
      data-slot="dialog-close"
      onClick={handleClick}
      {...props}
    >
      {children}
    </button>
  )
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-overlay"
      aria-hidden="true"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/45 duration-150 supports-backdrop-filter:backdrop-blur-xs animate-in fade-in-0",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  const { open, setOpen, titleId, descriptionId, hasDescription } =
    useDialogContext("DialogContent")
  const popupRef = React.useRef<HTMLDivElement | null>(null)
  const backdropPressedRef = React.useRef(false)

  React.useEffect(() => {
    if (!open) return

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

  return (
    <DialogPortal>
      <DialogOverlay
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
        data-slot="dialog-content"
        className={cn(
          "surface-float fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 rounded-2xl p-6 text-sm text-popover-foreground duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none sm:max-w-md animate-in fade-in-0 zoom-in-95",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogClose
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
          </DialogClose>
        )}
      </div>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogClose render={<Button variant="outline" />}>Fechar</DialogClose>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<"h2">) {
  const { titleId } = useDialogContext("DialogTitle")
  return (
    <h2
      id={titleId}
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-snug font-semibold tracking-tight",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  const { descriptionId, setHasDescription } =
    useDialogContext("DialogDescription")

  React.useEffect(() => {
    setHasDescription(true)
    return () => setHasDescription(false)
  }, [setHasDescription])

  return (
    <p
      id={descriptionId}
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
