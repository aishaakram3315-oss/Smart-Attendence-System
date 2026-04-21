import { useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Camera, Mail, Shield } from 'lucide-react'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import { Card } from '../components/ui/Card'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'

export default function Profile() {
  const { user, profile, refreshProfile } = useAuth()
  const [uploading, setUploading] = useState(false)

  const uploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true)
      if (!event.target.files?.length || !user) return

      const file = event.target.files[0]
      const fileExt = file.name.split('.').pop()
      const filePath = `${user.id}/avatar.${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true })

      if (uploadError) throw uploadError

      const { data } = supabase.storage.from('avatars').getPublicUrl(filePath)

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: data.publicUrl })
        .eq('id', user.id)

      if (updateError) throw updateError

      await refreshProfile()
      toast.success('Profile photo updated')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed'
      toast.error(message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <DashboardLayout title="Profile" subtitle="Your account and avatar">
      <div className="max-w-xl mx-auto">
        <Card className="overflow-hidden">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            <motion.div
              initial={{ scale: 0.96 }}
              animate={{ scale: 1 }}
              className="relative"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="h-28 w-28 rounded-2xl object-cover ring-4 ring-violet-500/20"
                />
              ) : (
                <div className="flex h-28 w-28 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 text-3xl font-bold text-violet-600 dark:text-violet-300">
                  {(profile?.name ?? '?').slice(0, 1).toUpperCase()}
                </div>
              )}
              <label className="absolute -bottom-2 -right-2 flex cursor-pointer items-center justify-center rounded-xl bg-violet-600 p-2.5 text-white shadow-lg hover:bg-violet-500">
                <Camera className="h-4 w-4" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={uploadAvatar}
                  disabled={uploading}
                />
              </label>
            </motion.div>
            <div className="flex-1 text-center sm:text-left space-y-1">
              <h2 className="text-xl font-semibold text-[var(--foreground)]">{profile?.name}</h2>
              <p className="flex items-center justify-center gap-2 text-sm text-[var(--muted)] sm:justify-start">
                <Mail className="h-4 w-4 shrink-0" />
                {user?.email}
              </p>
              <p className="flex items-center justify-center gap-2 text-sm text-[var(--muted)] sm:justify-start">
                <Shield className="h-4 w-4 shrink-0 capitalize" />
                {profile?.role}
              </p>
            </div>
          </div>
          <p className="mt-8 text-xs text-[var(--muted)]">
            Images are stored in Supabase Storage (bucket <code className="rounded bg-[var(--hover)] px-1">avatars</code>
            ). Use PNG or JPG under 2MB for best results.
          </p>
        </Card>
      </div>
    </DashboardLayout>
  )
}
