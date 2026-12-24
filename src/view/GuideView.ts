import Phaser from 'phaser'
import type { HintKey, RulesConfig } from '../rules/types.ts'
import type { Hint } from '../session/GameSession.ts'
import { addText, drawPanel } from './draw.ts'
import { guideFrame, HAND_FRAME, HAND_PRESS_FRAME, HOLD_FRAMES } from './frames.ts'
import type { GuideFace } from './frames.ts'
import type { Rect } from './layout.ts'
import { hintMessage, TEXT } from './messages.ts'

/** Where the fingertip goes, and on which side of it the hand is: 1 for below, -1 for above. */
export interface GuideTarget { x: number; y: number; side: 1 | -1 }

/** `top` is from the top of the strip. */
const PANEL = { width: 348, height: 50, top: 1 }
/** From the top left of the panel. */
const PORTRAIT = { x: 7, y: 4 }
/** `y` is that of the first of two lines. */
const WORDS = { x: 53, y: 8, width: 286, lineHeight: 18, maxLines: 2 }
/** How long each face of the talking guard stays, and how often it changes: about a second. */
const TALK = { ms: 120, changes: 8 }
/** The column of the fingertip in the picture of the hand. */
const FINGERTIP_X = 8
const HAND_BOB = 4
const BOB_MS = 450
/** One round of the holding hand, in steps: up, then one for each part of the ring, then one more with it full. */
const HOLD = { ms: 150, up: 3, steps: 3 + HOLD_FRAMES.length + 1 }
/** From the fingertip to the middle of the ring, towards the hand. */
export const RING_OFFSET = 4

/** The parking guard who explains the game, and the hand that shows what he means. Touches pass through both. */
export class GuideView {
  private readonly scene: Phaser.Scene
  private readonly config: RulesConfig
  private readonly onTalk: () => void
  // Every tween here is one of an object directly in one of these two, so that `clear` stops them all.
  /** The strip with the portrait and the words. */
  private readonly wordsLayer: Phaser.GameObjects.Container
  /** The hand and the ring around its finger. */
  private readonly handLayer: Phaser.GameObjects.Container
  /** Where the words are now, null while there are none. */
  private strip: Rect | null = null
  /** The last words, unless praise or a new attempt came after them. The guard does not say the same twice. */
  private lastSaid: HintKey | null = null

  /**
   * Create it after the views the hand points at. `wordsLayer` is an empty container for this view alone, created
   * before those views, so that cars drive in front of the words. `onTalk` runs whenever the guard starts to talk.
   */
  constructor(
    scene: Phaser.Scene, config: RulesConfig, wordsLayer: Phaser.GameObjects.Container, onTalk: () => void,
  ) {
    this.scene = scene
    this.config = config
    this.wordsLayer = wordsLayer
    this.onTalk = onTalk
    this.handLayer = scene.add.container()
  }

  /** Draws the strip and the hand again. Null for `hint` or `strip` removes both. */
  show(hint: Hint | null, strip: Rect | null, target: GuideTarget | null): void {
    this.clear()
    this.strip = hint && strip
    if (!hint || !strip) return

    const portrait = this.drawStrip(strip, 'point', hintMessage(hint.say, this.config))
    if (hint.say !== this.lastSaid) this.talk(portrait)
    this.lastSaid = hint.say
    if (!target) return
    if (hint.say === 'hold') this.showHoldingHand(target)
    else this.showBobbingHand(target)
  }

  /** A move has begun: takes the hand away. Praises until the next `show` if it finished a step the right way. */
  react(isStepLearnt: boolean): void {
    this.empty(this.handLayer)
    if (!isStepLearnt || !this.strip) return
    this.clear()
    this.drawStrip(this.strip, 'cheer', TEXT.praise)
    this.lastSaid = null
  }

  /** A new attempt begins: the guard says even the same words again. */
  forget(): void {
    this.lastSaid = null
  }

  private clear(): void {
    this.empty(this.wordsLayer)
    this.empty(this.handLayer)
  }

  private empty(layer: Phaser.GameObjects.Container): void {
    this.scene.tweens.killTweensOf(layer.list)
    layer.removeAll(true)
  }

  /** Returns the portrait. */
  private drawStrip(strip: Rect, face: GuideFace, words: string): Phaser.GameObjects.Image {
    const x = Math.floor(strip.x + (strip.width - PANEL.width) / 2)
    const y = strip.y + PANEL.top
    const panel = this.scene.add.graphics()
    drawPanel(panel, { x, y, width: PANEL.width, height: PANEL.height })
    const portrait = this.scene.add.image(x + PORTRAIT.x, y + PORTRAIT.y, 'sprites', guideFrame(face)).setOrigin(0)
    const text = addText(this.scene, x + WORDS.x, y + WORDS.y, words, { maxWidth: WORDS.width })
    const lines = text.getTextBounds().wrappedText.split('\n').length
    text.y += (WORDS.maxLines - lines) * WORDS.lineHeight / 2
    this.wordsLayer.add([panel, portrait, text])
    return portrait
  }

  private talk(portrait: Phaser.GameObjects.Image): void {
    let isMouthOpen = true
    this.scene.tweens.add({
      // Stays where it is: only the repeats matter.
      targets: portrait, x: portrait.x, duration: TALK.ms, repeat: TALK.changes,
      onStart: () => {
        portrait.setFrame(guideFrame('talk'))
        this.onTalk()
      },
      onRepeat: () => {
        isMouthOpen = !isMouthOpen
        portrait.setFrame(guideFrame(isMouthOpen ? 'talk' : 'point'))
      },
      onComplete: () => portrait.setFrame(guideFrame('point')),
    })
  }

  private showBobbingHand(target: GuideTarget): void {
    const hand = createHand(this.scene, target)
    this.handLayer.add(hand)
    this.scene.tweens.add({
      targets: hand, y: target.y + target.side * HAND_BOB, duration: BOB_MS, ease: 'Sine.easeInOut',
      yoyo: true, repeat: -1,
    })
  }

  private showHoldingHand(target: GuideTarget): void {
    const { x, y, side } = target
    const hand = createHand(this.scene, target)
    const ring = this.scene.add.image(x, y + side * RING_OFFSET, 'sprites', HOLD_FRAMES[0]).setVisible(false)
    this.handLayer.add([ring, hand])
    let step = 0
    this.scene.tweens.add({
      // Stays where it is: only the repeats matter.
      targets: hand, x, duration: HOLD.ms, repeat: -1,
      onRepeat: () => {
        step = (step + 1) % HOLD.steps
        const isPressed = step >= HOLD.up
        hand.setFrame(isPressed ? HAND_PRESS_FRAME : HAND_FRAME)
        ring.setVisible(isPressed)
        if (isPressed) ring.setFrame(HOLD_FRAMES[Math.min(step - HOLD.up, HOLD_FRAMES.length - 1)])
      },
    })
  }
}

/** A hand with its fingertip at the target. */
export function createHand(scene: Phaser.Scene, { x, y, side }: GuideTarget): Phaser.GameObjects.Image {
  const hand = scene.add.image(x, y, 'sprites', HAND_FRAME).setFlipY(side === -1)
  return hand.setDisplayOrigin(FINGERTIP_X, side === 1 ? 0 : hand.height)
}
