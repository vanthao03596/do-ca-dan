import Phaser from 'phaser'
import { addText, COLORS, drawButton } from './draw.ts'
import type { ButtonLook } from './draw.ts'
import { MIN_TOUCH_PIXELS } from './pixelScale.ts'

const PRESSED_DEPTH = 2
/** From the middle of a button up to that of its face: the wall below is thicker than the outline above. */
const FACE_OFFSET = -2
/** From the middle of a button to that of its touch area, which so fills the bar and stays off the yard. */
const TOUCH_OFFSET = -1

/**
 * An event of the scene, for when something new comes up under the fingers: every button forgets those that are down,
 * so none of them taps it any more, no matter where and when it lifts.
 */
export const DROP_TOUCHES_EVENT = 'drop-touches'

/**
 * A button centred on its own position. `onTap` gets the time the finger went down.
 * The touch area covers the face and is at least `MIN_TOUCH_PIXELS` wide and high, so leave room around a smaller face.
 * An image as its face becomes part of the button.
 */
export function createButton(
  scene: Phaser.Scene, face: string | Phaser.GameObjects.Image, { width, height }: { width: number; height: number },
  onTap: (downTime: number) => void, look: ButtonLook,
): Phaser.GameObjects.Container {
  const box = scene.add.graphics()
  const label = typeof face === 'string'
    ? addText(scene, 0, FACE_OFFSET, face, { color: COLORS.line }).setOrigin(0.5)
    : face.setPosition(0, FACE_OFFSET)

  /** The top sinks and the bottom stays, so a pressed button never leaves its place. */
  const draw = (isPressed: boolean) => {
    const depth = isPressed ? PRESSED_DEPTH : 0
    drawButton(box.clear(), { x: -width / 2, y: -height / 2, width, height }, look, depth)
    label.y = FACE_OFFSET + depth
  }
  draw(false)

  const touch = createTouchZone(scene, { width, height }, TOUCH_OFFSET, { onPress: draw, onTap })
  return scene.add.container(0, 0, [box, label, touch])
}

/**
 * The part of a button that feels fingers: at least `MIN_TOUCH_PIXELS` wide and high, centred on `y`.
 * `onPress` is only for the look and may repeat itself. `onTap` gets the time the finger went down.
 */
export function createTouchZone(
  scene: Phaser.Scene, { width, height }: { width: number; height: number }, y: number,
  { onPress, onTap }: { onPress: (isPressed: boolean) => void; onTap: (downTime: number) => void },
): Phaser.GameObjects.Zone {
  const touch = scene.add.zone(
    0, y, Math.max(width, MIN_TOUCH_PIXELS), Math.max(height, MIN_TOUCH_PIXELS),
  ).setInteractive()

  // By pointer id, when each finger last went down on this button.
  const downTimes = new Map<number, number>()
  /** The pointers that hold it down now. Only for the look. */
  const holding = new Set<number>()
  const hold = (id: number) => {
    holding.add(id)
    onPress(true)
  }
  const release = ({ id }: Phaser.Input.Pointer) => {
    holding.delete(id)
    onPress(holding.size > 0)
  }
  touch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, ({ id, downTime }: Phaser.Input.Pointer) => {
    downTimes.set(id, downTime)
    hold(id)
  })
  touch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, ({ id, downTime, isDown }: Phaser.Input.Pointer) => {
    // Back on the button it went down on: letting go is a tap again.
    if (isDown && downTimes.get(id) === downTime) hold(id)
  })
  touch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, release)
  touch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
    const { id, downTime, wasCanceled } = pointer
    release(pointer)
    // A finger that slid here from a car is not a tap on the button, nor is a touch the system took away.
    if (downTimes.get(id) === downTime && !wasCanceled) onTap(downTime)
  })

  const releaseAll = () => {
    downTimes.clear()
    holding.clear()
    onPress(false)
  }
  // The end of a touch may never arrive once the page is hidden.
  scene.game.events.on(Phaser.Core.Events.HIDDEN, releaseAll)
  scene.events.on(DROP_TOUCHES_EVENT, releaseAll)
  touch.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.game.events.off(Phaser.Core.Events.HIDDEN, releaseAll)
    scene.events.off(DROP_TOUCHES_EVENT, releaseAll)
  })
  return touch
}
