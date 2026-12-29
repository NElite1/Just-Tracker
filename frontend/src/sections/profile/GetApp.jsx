import { CodeXml, Download, ExternalLink, ShieldCheck } from 'lucide-react'
import { InstallButton } from '../../shell/InstallButton.jsx'
import { isNative, system } from '../../shell/platform.js'

const CODE = 'https://github.com/NElite1/Just-Tracker'
const NEWEST = `${CODE}/releases/latest`

// The names are given in .github/workflows/apps.yml, and always lead to the newest version.
const APPS = [
  {
    id: 'android',
    name: 'Android',
    file: 'Just-Tracker.apk',
    needs: 'Android 8 or newer',
    hint: 'A test version, without reminders yet. A newer one can’t be installed over it: save your data file first, then uninstall the old one. Android asks before it installs an app that is not from a store.',
  },
  {
    id: 'windows',
    name: 'Windows',
    file: 'Just-Tracker-Setup.exe',
    needs: 'Windows 10 or newer',
    hint: 'Windows warns about an unknown publisher, as the file has no paid certificate. To go on, press More info, then Run anyway.',
  },
  {
    id: 'linux',
    name: 'Linux',
    file: 'Just-Tracker.deb',
    needs: 'Ubuntu, Debian and Mint',
    hint: 'Open the file to install it.',
  },
]

const NAMES = { android: 'Android', windows: 'Windows', linux: 'Linux' }

/** The real apps to download on the website, and in the apps themselves which version this is. */
export function GetApp() {
  return (
    <section id="get-app" className="get-app panel" aria-labelledby="get-app-title">
      <h2 id="get-app-title">{isNative() ? 'About this app' : 'Get the app'}</h2>
      {isNative() ? <ThisVersion /> : <Downloads />}
      <div className="open-code">
        <ShieldCheck size={22} aria-hidden="true" />
        <div>
          <h3>Just-Tracker is a totally legit app</h3>
          <p>
            All of its code is open and accessible for everyone. Anyone can read it, check what it does and build the app
            from it. GitHub builds the apps you download from that same code.
          </p>
          <a className="button" href={CODE} target="_blank" rel="noreferrer">
            <CodeXml size={16} aria-hidden="true" />
            See the code
          </a>
        </div>
      </div>
    </section>
  )
}

function Downloads() {
  const here = system()
  // The one for this device first.
  const apps = [...APPS].sort((a, b) => (b.id === here) - (a.id === here))
  return (
    <>
      <p>
        Just-Tracker as an app of its own, free and without an account. It starts empty: to bring your goals along, save
        your data file here and open it in the app.
      </p>
      <ul className="app-list">
        {apps.map(({ id, name, file, needs, hint }) => (
          <li key={id}>
            <div>
              <b>{name}</b>
              <span>{id === here ? `${needs}. For this device` : needs}</span>
            </div>
            <a
              className={`button ${id === here ? 'button-main' : ''}`}
              href={`${NEWEST}/download/${file}`}
              aria-label={`Download for ${name}`}
            >
              <Download size={16} aria-hidden="true" />
              Download
            </a>
            <p>{hint}</p>
          </li>
        ))}
      </ul>
      <div className="from-browser">
        <p>
          On an iPhone, iPad or Mac, or if you want no download at all, install Just-Tracker from the browser. It keeps the
          goals you have here.
        </p>
        <InstallButton label="Install from the browser" />
      </div>
    </>
  )
}

function ThisVersion() {
  return (
    <>
      <p>
        This is version {import.meta.env.APP_VERSION} for {NAMES[system()] ?? 'this device'}. The app doesn’t look for
        updates by itself.
      </p>
      <a className="button" href={NEWEST} target="_blank" rel="noreferrer">
        <ExternalLink size={16} aria-hidden="true" />
        See the newest version
      </a>
    </>
  )
}
