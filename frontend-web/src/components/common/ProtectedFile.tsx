import { motion } from 'framer-motion'
import { useProtectedFile } from '../../hooks/useProtectedFile'
import { cn } from '../../utils/cn'

interface ProtectedImageProps {
  path?: string | null
  alt: string
  className?: string
  /** Change it after replacing the file */
  version?: number
}

/** Thumbnail of a private document (a PDF shows an icon). */
export const ProtectedImage = ({ path, alt, className, version }: ProtectedImageProps) => {
  const { file, failed } = useProtectedFile(path, version)
  if (file && !file.isPdf) return <img src={file.url} alt={alt} className={className} />
  return (
    <div className={cn('flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400', !file && !failed && 'animate-pulse', className)}>
      {(file || failed) && (
        <span className="material-symbols-outlined text-4xl" title={failed ? 'Document indisponible' : 'PDF'}>
          {failed ? 'broken_image' : 'picture_as_pdf'}
        </span>
      )}
    </div>
  )
}

/** Full-screen preview of a private document. */
export const DocumentPreviewModal = ({ path, onClose }: { path: string; onClose: () => void }) => {
  const { file, failed } = useProtectedFile(path)
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
      <div className="absolute top-6 right-6 flex items-center gap-3 z-20">
        {file?.isPdf && (
          // Some browsers do not run their PDF viewer inside a sandboxed frame
          <a
            href={file.url}
            target="_blank"
            rel="noopener noreferrer"
            className="h-12 px-5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-full flex items-center gap-2 transition-all"
          >
            <span className="material-symbols-outlined text-lg">open_in_new</span> Ouvrir le PDF
          </a>
        )}
        <button
          onClick={onClose}
          aria-label="Fermer"
          className="w-12 h-12 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center transition-all"
        >
          <span className="material-symbols-outlined text-2xl">close</span>
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative z-10 w-full max-w-5xl h-[85vh] bg-slate-900 rounded-[2rem] shadow-2xl border border-white/10 overflow-hidden flex items-center justify-center"
      >
        {failed && <p className="text-white/70 font-semibold">Document indisponible</p>}
        {!file && !failed && <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin" />}
        {file && (file.isPdf ? (
          <iframe src={file.url} sandbox="" referrerPolicy="no-referrer" className="w-full h-full bg-white" title="Aperçu du document" />
        ) : (
          <img src={file.url} className="max-w-full max-h-full object-contain rounded-xl p-2" alt="Aperçu du document" />
        ))}
      </motion.div>
    </div>
  )
}
