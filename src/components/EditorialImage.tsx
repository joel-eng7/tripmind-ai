import { useState } from 'react'

interface EditorialImageProps {
  src: string
  alt: string
  className?: string
  loading?: 'lazy' | 'eager'
}

export function EditorialImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false)

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-[#D9CBB5]/45 text-[#183A35] font-serif text-xs px-3 text-center ${className}`}
      >
        <span>{alt}</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      onError={() => setFailed(true)}
      className={className}
    />
  )
}
