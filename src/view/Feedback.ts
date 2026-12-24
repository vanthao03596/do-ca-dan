import Phaser from 'phaser'
import driveUrl from '../assets/sound/drive.wav'
import fallUrl from '../assets/sound/fall.wav'
import hornUrl from '../assets/sound/horn.wav'
import loseUrl from '../assets/sound/lose.wav'
import standUrl from '../assets/sound/stand.wav'
import startUrl from '../assets/sound/start.wav'
import talkUrl from '../assets/sound/talk.wav'
import winUrl from '../assets/sound/win.wav'
import type { Settings } from '../session/settings.ts'

export type SoundName = 'start' | 'drive' | 'horn' | 'fall' | 'stand' | 'win' | 'lose' | 'talk'

const URLS: Record<SoundName, string> = {
  start: startUrl, drive: driveUrl, horn: hornUrl, fall: fallUrl, stand: standUrl, win: winUrl, lose: loseUrl,
  talk: talkUrl,
}
/** A sound that could not start within this time no longer fits what is on screen. */
const MAX_LATE_MS = 150
const CONFIRM_MS = 30

/** Sound and vibration, each only while its switch is on. Whatever is missing or fails is skipped. */
export class Feedback {
  /** Whether the browser knows vibration. The device may still have no motor. */
  readonly canVibrate = typeof navigator.vibrate === 'function'
  private readonly scene: Phaser.Scene
  private readonly settings: Settings
  /** Null without Web Audio. */
  private readonly context: AudioContext | null
  /** The last sound asked for while the browser held sound back. */
  private waiting: { name: SoundName; detune: number; askedAt: number } | null = null

  /**
   * `settings` is read again at every use. Loads the sounds itself, so create it after `preload`:
   * the game then never waits for them.
   */
  constructor(scene: Phaser.Scene, settings: Settings) {
    this.scene = scene
    this.settings = settings
    for (const [name, url] of Object.entries(URLS)) scene.load.audio(name, url)
    scene.load.start()

    const { sound } = scene
    this.context = sound instanceof Phaser.Sound.WebAudioSoundManager ? sound.context : null
    const onStateChange = () => this.playWaiting()
    this.context?.addEventListener('statechange', onStateChange)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.context?.removeEventListener('statechange', onStateChange)
    })
  }

  /** `detune` is in cents: 100 is one semitone up. */
  play(name: SoundName, detune = 0): void {
    const { sound, cache } = this.scene
    if (!this.settings.sound || !cache.audio.exists(name)) return
    // Before the first touch, and in a window without focus, Phaser would keep every sound and start all at once.
    if (this.context && this.context.state !== 'running') {
      this.waiting = { name, detune, askedAt: performance.now() }
      return
    }
    if (!this.context && sound.locked) return
    sound.play(name, { detune })
  }

  vibrate(pattern: number | number[]): void {
    if (!this.settings.vibration || !this.canVibrate) return
    try {
      navigator.vibrate(pattern)
    } catch {
      // Some browsers have it but do not allow it.
    }
  }

  /** Call it after a switch changed: lets the player hear or feel that it is on, or stops what is playing. */
  confirm(key: keyof Settings): void {
    if (key === 'vibration') return this.vibrate(CONFIRM_MS)
    if (this.settings.sound) return this.play('horn')
    this.waiting = null
    this.scene.sound.removeAll()
  }

  private playWaiting(): void {
    if (this.context?.state !== 'running' || !this.waiting) return
    const { name, detune, askedAt } = this.waiting
    this.waiting = null
    if (performance.now() - askedAt <= MAX_LATE_MS) this.play(name, detune)
  }
}
