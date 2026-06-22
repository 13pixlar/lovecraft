import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

type ImageLightboxProps = {
  src: string
  alt: string
  open: boolean
  onOpenChange: (open: boolean) => void
  className?: string
}

export function ImageLightbox({ src, alt, open, onOpenChange, className }: ImageLightboxProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        overlayClassName="bg-black/80 supports-backdrop-filter:backdrop-blur-sm"
        className={cn(
          'flex max-h-[calc(100dvh-2rem)] max-w-[calc(100dvw-2rem)] items-center justify-center border-0 bg-transparent p-0 shadow-none ring-0 sm:max-w-[min(90vw,56rem)]',
          className,
        )}
      >
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <DialogDescription className="sr-only">Förstorad bild. Tryck Escape eller bakåt för att stänga.</DialogDescription>
        <img
          src={src}
          alt={alt}
          className="max-h-[calc(100dvh-2rem)] w-auto max-w-full rounded-lg object-contain"
          decoding="async"
        />
      </DialogContent>
    </Dialog>
  )
}
