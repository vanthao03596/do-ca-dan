import Phaser from 'phaser'

export class Game extends Phaser.Scene {
  constructor() {
    super('Game')
  }

  create() {
    const { width, height } = this.scale

    const text = this.add
      .text(width / 2, height / 2, `Phaser ${Phaser.VERSION}`, { fontSize: '48px' })
      .setOrigin(0.5)

    this.tweens.add({
      targets: text,
      scale: 1.2,
      duration: 800,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    })
  }
}
