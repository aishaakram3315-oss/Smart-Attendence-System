import { motion } from 'framer-motion'

export function LoadingPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--app-bg)]">
      <motion.div
        className="h-10 w-10 rounded-full border-2 border-violet-500/30 border-t-violet-500"
        animate={{ rotate: 360 }}
        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
      />
    </div>
  )
}
