import { cn } from '../../lib/utils'

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 shadow-[var(--card-shadow)] backdrop-blur-sm transition-shadow hover:shadow-lg',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
