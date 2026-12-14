import { useRef } from 'react'
import './SettingsPage.css'

const ASSETS = '/ludo%20setting'

export default function SettingsControl({ settings, onOpen, onChange, onSave, onDiscard }) {
  const dialog = useRef(null)

  function save(event) {
    event.preventDefault()
    onSave()
    dialog.current.close()
  }

  return <>
    <button type="button" className="setup-settings-button" aria-label="Settings" aria-haspopup="dialog"
      onClick={() => { onOpen(); dialog.current.showModal() }}>
      <span aria-hidden="true">⚙</span>
    </button>
    <dialog ref={dialog} className="music-settings-page" aria-labelledby="music-settings-title" onClose={onDiscard}>
      <div className="music-settings-layout">
        <form className="music-settings-frame" onSubmit={save}>
          <header className="music-settings-heading">
            <h1 id="music-settings-title">Settings</h1>
          </header>
          <div className="music-settings-panel">
            <div className="music-settings-row">
              <span className="music-settings-icon"><img src={`${ASSETS}/music.png`} alt="" /></span>
              <span className="music-settings-label">Background Music</span>
              <button type="button" className="music-settings-toggle" role="switch" aria-label="Background Music"
                aria-checked={settings.enabled} onClick={() => onChange({ ...settings, enabled: !settings.enabled })}>
                <img src={`${ASSETS}/switch-${settings.enabled ? 'on' : 'off'}.png`} alt="" />
              </button>
            </div>
            <label className="music-settings-row music-settings-volume">
              <span className="music-settings-icon"><img src={`${ASSETS}/volume.png`} alt="" /></span>
              <span className="music-settings-label">Master Volume</span>
              <output aria-hidden="true">{settings.volume}%</output>
              <input type="range" min="0" max="100" value={settings.volume} aria-label="Master Volume"
                aria-valuetext={`${settings.volume}%`} style={{ '--music-volume': `${settings.volume}%` }}
                onChange={(event) => onChange({ ...settings, volume: event.target.valueAsNumber })} />
            </label>
          </div>
          <div className="music-settings-actions">
            <button type="submit" className="music-settings-save">Save</button>
            <button type="button" className="music-settings-back" onClick={() => dialog.current.close()}>Back</button>
          </div>
        </form>
      </div>
    </dialog>
  </>
}
