import { CircleAlert, CircleCheck, TriangleAlert, Keyboard, MonitorSmartphone, QrCode as QrIcon, ScanLine, Undo2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useStore } from '../data/useStore.js'
import { formatNumber } from '../lib/text.js'
import { useToast } from '../ui/useToast.js'
import { CODE_MINUTES, isCode, showCode as spaced } from './code.js'
import { CodeInput } from './CodeInput.jsx'
import { QrCode } from './QrCode.jsx'
import { QrScanner } from './QrScanner.jsx'
import {
  backToStart,
  chooseQr,
  closeSync,
  connectApp,
  enterCode,
  scanQr,
  showCode,
  startQr,
  submitCode,
  undoSync,
  useSync,
} from './session.js'
import { describeResult } from './words.js'
import '../ui/dialog.css'
import './sync.css'

const ROWS = [
  ['goals', 'Goals'],
  ['days', 'Active days'],
  ['stories', 'Stories'],
  ['photos', 'Photos'],
]

const STEPS = {
  choose: Choose,
  'show-code': ShowCode,
  'enter-code': EnterCode,
  searching: Searching,
  qr: ChooseQr,
  'qr-show': ShowQr,
  'qr-scan': ScanQr,
  working: Working,
  confirm: Confirm,
  done: Done,
  error: Problem,
}

/** Syncing with another device, from choosing how to connect to what changed. */
export function SyncDialog({ onFilled }) {
  const { data, dispatch, demo } = useStore()
  const sync = useSync()
  const dialog = useRef(null)
  const latest = useRef(null)
  useEffect(() => {
    latest.current = { data, onFilled }
  }, [data, onFilled])

  useEffect(() => {
    if (demo) return
    return connectApp({
      getData: () => latest.current.data,
      merge(theirs) {
        dispatch({ type: 'sync/merge', theirs })
        latest.current.onFilled()
      },
      rename: (name) => dispatch({ type: 'profile/save', profile: { name } }),
      replace: (before) => dispatch({ type: 'replace', data: before }),
    })
  }, [demo, dispatch])

  const open = sync.step !== 'closed'
  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal()
    if (!open && dialog.current.open) dialog.current.close()
  }, [open])

  const Step = STEPS[sync.step]
  return (
    <dialog
      ref={dialog}
      className="dialog sync"
      aria-label="Sync devices"
      onCancel={(event) => {
        event.preventDefault()
        closeSync()
      }}
    >
      {Step && <Step key={sync.step} {...sync} />}
    </dialog>
  )
}

/** One step. Its title takes the focus, so a screen reader says where the user is. */
function Page({ title, children, buttons }) {
  const heading = useRef(null)
  useEffect(() => {
    if (!heading.current.closest('dialog').querySelector('[data-first]')) heading.current.focus()
  }, [])
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <div className="dialog-body">{children}</div>
      <div className="button-row dialog-buttons">{buttons}</div>
    </>
  )
}

const Cancel = ({ children = 'Cancel' }) => (
  <button type="button" className="button" onClick={closeSync}>
    {children}
  </button>
)

const Back = ({ to = backToStart }) => (
  <button type="button" className="button button-quiet" onClick={to}>
    Back
  </button>
)

function Way({ Icon, title, text, onClick }) {
  return (
    <button type="button" className="sync-way" onClick={onClick}>
      <Icon size={20} aria-hidden="true" />
      <span>
        <b>{title}</b>
        <span>{text}</span>
      </span>
    </button>
  )
}

function Choose() {
  return (
    <Page title="Sync two devices" buttons={<Cancel />}>
      <p>Connect both to the same <span className="keep">Wi-Fi</span> or hotspot, and open Just-Tracker on both.</p>
      <div className="sync-ways">
        <Way Icon={MonitorSmartphone} title="Show a code" text="Then type it on the other device." onClick={showCode} />
        <Way Icon={Keyboard} title="Enter a code" text="The other device is showing one." onClick={enterCode} />
        <Way Icon={QrIcon} title="No internet? Use QR codes" text="Both devices need a camera." onClick={chooseQr} />
      </div>
      <p className="field-hint">
        A code needs a little internet, only so the devices can find each other. Your data goes straight from one to the
        other, encrypted.
      </p>
    </Page>
  )
}

const TROUBLE = {
  relays: 'The devices can’t find each other without internet. Use QR codes instead.',
  blocked: 'The devices found each other, but this network keeps them apart. Check that both are on the same Wi-Fi, or use QR codes.',
  slow: 'Still looking. Are both devices on the same Wi-Fi or hotspot, with Just-Tracker open?',
  'slow-qr': 'Still connecting. Check that both devices are on the same Wi-Fi or hotspot, then start again.',
}

/** Help for a connection that doesn't come, under whatever is on screen. */
function Trouble({ kind }) {
  return (
    <div className="sync-trouble" role="status">
      {kind && (
        <>
          <p>{TROUBLE[kind]}</p>
          <button type="button" className="text-button" onClick={chooseQr}>
            {kind === 'slow-qr' ? 'Start again' : 'Use QR codes'}
          </button>
        </>
      )}
    </div>
  )
}

function ShowCode({ code, trouble }) {
  return (
    <Page
      title="Type this code on the other device"
      buttons={
        <>
          <Back />
          <Cancel />
        </>
      }
    >
      <p className="sync-code" aria-label={[...code].join(' ')}>
        {spaced(code)}
      </p>
      <p>There, open Profile, Sync a device, Enter a code.</p>
      <Wait>Waiting for the other device…</Wait>
      <p className="field-hint">It works once, for {CODE_MINUTES} minutes.</p>
      <Trouble kind={trouble} />
    </Page>
  )
}

function EnterCode() {
  const [code, setCode] = useState('')
  const [wrong, setWrong] = useState(null)
  const id = useId()

  const submit = (event) => {
    event.preventDefault()
    if (isCode(code)) return submitCode(code)
    setWrong(
      code.length < 8
        ? 'The code has 8 letters and numbers.'
        : 'Check the code again: it never has 0, O, 1, I or L.',
    )
    document.getElementById(id).focus()
  }

  return (
    <form onSubmit={submit}>
      <Page
        title="Enter the code"
        buttons={
          <>
            <Back />
            <button type="submit" className="button button-main">
              Connect
            </button>
          </>
        }
      >
        <label htmlFor={id}>The code on your other device</label>
        <CodeInput
          id={id}
          value={code}
          onChange={(next) => {
            setCode(next)
            setWrong(null)
          }}
          autoFocus
          data-first
          aria-invalid={Boolean(wrong)}
          aria-describedby={wrong ? `${id}-wrong` : undefined}
        />
        {wrong && (
          <p id={`${id}-wrong`} className="field-error" role="alert">
            <CircleAlert size={15} aria-hidden="true" />
            {wrong}
          </p>
        )}
      </Page>
    </form>
  )
}

function Wait({ children }) {
  return (
    <p className="sync-wait" role="status">
      <span className="sync-dot" aria-hidden="true" />
      {children}
    </p>
  )
}

function Searching({ text, device, trouble }) {
  return (
    <Page title={device ? `Sync with ${device.name}` : 'Connecting'} buttons={<Cancel />}>
      <Wait>{text}</Wait>
      <Trouble kind={trouble} />
    </Page>
  )
}

function Working({ text }) {
  return (
    <Page title="Syncing" buttons={<Cancel />}>
      <Wait>{text}</Wait>
    </Page>
  )
}

function ChooseQr() {
  return (
    <Page
      title="Sync with QR codes"
      buttons={
        <>
          <Back />
          <Cancel />
        </>
      }
    >
      <p>
        Connect both devices to the same <span className="keep">Wi-Fi</span> or hotspot. It doesn’t need internet. Each device scans the other once,
        so both will ask for the camera.
      </p>
      <div className="sync-ways">
        <Way Icon={QrIcon} title="Show the first QR code" text="Best on the laptop." onClick={startQr} />
        <Way Icon={ScanLine} title="Scan the first QR code" text="Best on the phone." onClick={scanQr} />
      </div>
    </Page>
  )
}

function ShowQr({ text, first, next }) {
  return (
    <Page
      title={first ? '1. Scan this with the other device' : '2. Show this to the first device'}
      buttons={
        <>
          <Cancel />
          {first && (
            <button type="button" className="button button-main" onClick={next}>
              <ScanLine size={16} aria-hidden="true" />
              Next: scan the other
            </button>
          )}
        </>
      }
    >
      <QrCode text={text} label={first ? 'First QR code' : 'Second QR code'} />
      <p>
        {first
          ? 'On the other device choose “Scan the first QR code”. When it shows a code of its own, go on.'
          : 'On the first device press “Next: scan the other”, then hold this screen in front of its camera.'}
      </p>
      {!first && <Wait>Waiting for the first device…</Wait>}
    </Page>
  )
}

function ScanQr({ first, stream, found, problem }) {
  return (
    <Page title={first ? '2. Scan the other device' : '1. Scan the first device'} buttons={<Cancel />}>
      <QrScanner stream={stream} onFound={found} />
      <p>Hold the QR code in front of the camera, about a hand away.</p>
      {problem && (
        <p className="field-error" role="alert">
          <CircleAlert size={15} aria-hidden="true" />
          {problem}
        </p>
      )}
    </Page>
  )
}

/** With two different names, stopping is the main button and going on needs a clear yes. */
function Confirm({ other, names, holds, answer }) {
  return (
    <Page
      title={names ? 'Are both devices yours?' : `Mix with ${other.name}?`}
      buttons={
        <>
          <button type="button" className={`button ${names ? 'button-main' : ''}`} onClick={() => closeSync()}>
            {names ? 'Stop' : 'No'}
          </button>
          <button type="button" className={`button ${names ? '' : 'button-main'}`} onClick={() => answer(true)}>
            {names ? 'Both are mine' : 'Mix both'}
          </button>
        </>
      }
    >
      {names ? (
        <>
          <p className="sync-warning" role="alert">
            <TriangleAlert size={18} aria-hidden="true" />
            <span>
              The names are different: <b>{names.here}</b> here and <b>{names.there}</b> on {other.name}.
            </span>
          </p>
          <p>
            If these are two people, stop. Mixing would put the goals, stories and photos of both on both devices. Nothing
            has been copied yet.
          </p>
        </>
      ) : (
        <p>
          {other.person ? `It belongs to ${other.person}. ` : ''}Go on only if it is your own. Both devices will have
          everything from both.
        </p>
      )}
      <table className="compare">
        <thead>
          <tr>
            <td />
            <th scope="col">This device</th>
            <th scope="col">{other.name}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([key, name]) => (
            <tr key={key}>
              <th scope="row">{name}</th>
              <td>{formatNumber(holds[key])}</td>
              <td>{formatNumber(other.holds[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Page>
  )
}

/** After mixing two different names: one person may want one name. */
function Names({ here, there, outcome, name, answer, device, canUndo }) {
  const [busy, setBusy] = useState(false)
  const choose = (choice) => () => {
    setBusy(true)
    answer(choice)
  }
  return (
    <section className="sync-names" aria-label="The two names">
      {outcome ? (
        // The pressed button is gone, so the answer takes the focus.
        <p role="status" tabIndex={-1} ref={(text) => busy && text?.focus()}>
          {outcome === 'one' && `Both devices say ${name} now.`}
          {outcome === 'kept' && `The names stay: ${here} here, ${there} on ${device}.`}
          {outcome === 'here' &&
            `This device says ${name}. ${device} was already closed, so change the name there in Profile.`}
        </p>
      ) : (
        <>
          <h3>Use one name on both?</h3>
          <p>
            This device says {here}, {device} says {there}.
          </p>
          <div className="button-row">
            {[here, there].map((choice) => (
              <button key={choice} type="button" className="button" disabled={busy} onClick={choose(choice)}>
                {choice}
              </button>
            ))}
            <button type="button" className="button button-quiet" disabled={busy} onClick={choose(null)}>
              Keep both names
            </button>
          </div>
          {canUndo && <p className="field-hint">Not your device after all? Press Undo here and on the other one.</p>}
        </>
      )}
    </section>
  )
}

function Done({ other, result, confirmed, names }) {
  const toast = useToast()
  return (
    <Page
      title={confirmed ? 'Both devices are the same now' : 'This device is up to date'}
      buttons={
        <>
          {result.canUndo && (
            <button
              type="button"
              className="button button-quiet"
              onClick={async () => {
                if (await undoSync()) toast({ text: 'The sync was undone on this device.' })
              }}
            >
              <Undo2 size={16} aria-hidden="true" />
              Undo
            </button>
          )}
          <button type="button" className="button button-main" onClick={closeSync}>
            Done
          </button>
        </>
      }
    >
      {result.isNew ? (
        <>
          <p className="sync-from">
            <CircleCheck size={18} aria-hidden="true" />
            From {other.name}:
          </p>
          <ul className="sync-changes">
            {describeResult(result).map((part) => (
              <li key={part}>{part}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="sync-from">
          <CircleCheck size={18} aria-hidden="true" />
          This device already had everything.
        </p>
      )}
      {!confirmed && <p>The connection ended early, so {other.name} may not have everything. Sync once more.</p>}
      {names && <Names {...names} device={other.name} canUndo={result.canUndo} />}
    </Page>
  )
}

function Problem({ message, again }) {
  return (
    <Page
      title="The sync did not finish"
      buttons={
        <>
          <Cancel>Close</Cancel>
          <button type="button" className="button button-main" onClick={again}>
            Try again
          </button>
        </>
      }
    >
      <p>{message}</p>
    </Page>
  )
}
