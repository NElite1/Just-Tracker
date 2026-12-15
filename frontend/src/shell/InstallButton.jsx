import { Download, Share, SquarePlus } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx'
import { install, useInstallState } from './install.js'

/**
 * Installs the app, or on iPhone and iPad shows how. Renders nothing where the
 * app is installed already or the browser can't install it.
 */
export function InstallButton({ className = 'button', label = 'Install app' }) {
  const state = useInstallState()
  const [showSteps, setShowSteps] = useState(false)
  if (state !== 'ready' && state !== 'ios') return null

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => (state === 'ready' ? install() : setShowSteps(true))}
        title="Install Just-Tracker on this device"
      >
        <Download size={16} aria-hidden="true" />
        {label}
      </button>
      <ConfirmDialog
        open={showSteps}
        title="Add Just-Tracker to your Home Screen"
        action="Got it"
        cancel={null}
        danger={false}
        onCancel={() => setShowSteps(false)}
        onConfirm={() => setShowSteps(false)}
      >
        <ol className="install-steps">
          <li>
            <Share size={18} aria-hidden="true" />
            <span>
              Tap <strong>Share</strong> in the browser bar.
            </span>
          </li>
          <li>
            <SquarePlus size={18} aria-hidden="true" />
            <span>
              Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
            </span>
          </li>
        </ol>
        <p>
          Just-Tracker then opens from its own icon, full screen and without internet, and the iPhone keeps its data
          safe from clean-ups.
        </p>
      </ConfirmDialog>
    </>
  )
}
