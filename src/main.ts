import Phaser from "phaser";
import "./style.css";

const WIDTH = 960;
const HEIGHT = 540;
const SAVE_KEY = "machinamon-save-v1";
const HATCH_GOAL = 120;
const TEEN_GOAL = 180;
const ADULT_GOAL = 520;

type LifeStage = "egg" | "child" | "teen" | "adult";
type UpgradeId = "autoWinder" | "warmLamp" | "gearSnacks";

interface EggDef {
  name: string;
  tint: number;
  trait: string;
  hatchMod: number;
  boltMod: number;
  growthMod: number;
}

interface UpgradeDef {
  id: UpgradeId;
  name: string;
  note: string;
  baseCost: number;
  scale: number;
}

interface SaveState {
  selectedEgg: number | null;
  hatched: boolean;
  stage: 0 | 1 | 2;
  hatch: number;
  growth: number;
  bolts: number;
  upgrades: Record<UpgradeId, number>;
  lastSeen: number;
}

interface UpgradeUi {
  def: UpgradeDef;
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  zone: Phaser.GameObjects.Zone;
}

const EGGS: EggDef[] = [
  {
    name: "Brass Gear",
    tint: 0xf6c55c,
    trait: "steady",
    hatchMod: 1,
    boltMod: 1.12,
    growthMod: 1,
  },
  {
    name: "Circuit Blue",
    tint: 0x5cc7ff,
    trait: "quick",
    hatchMod: 1.18,
    boltMod: 1,
    growthMod: 1,
  },
  {
    name: "Moss Copper",
    tint: 0x8bd35a,
    trait: "patient",
    hatchMod: 0.95,
    boltMod: 1,
    growthMod: 1.18,
  },
  {
    name: "Boiler Red",
    tint: 0xff6c4d,
    trait: "active",
    hatchMod: 1,
    boltMod: 1.24,
    growthMod: 0.95,
  },
  {
    name: "Clockwork Pearl",
    tint: 0xf5efe0,
    trait: "balanced",
    hatchMod: 1.08,
    boltMod: 1.08,
    growthMod: 1.08,
  },
];

const UPGRADES: UpgradeDef[] = [
  {
    id: "autoWinder",
    name: "Auto Winder",
    note: "idle bolts",
    baseCost: 18,
    scale: 1.62,
  },
  {
    id: "warmLamp",
    name: "Warm Lamp",
    note: "faster hatch",
    baseCost: 24,
    scale: 1.68,
  },
  {
    id: "gearSnacks",
    name: "Gear Snacks",
    note: "faster growth",
    baseCost: 34,
    scale: 1.72,
  },
];

const STAGE_NAMES: Record<LifeStage, string> = {
  egg: "Egg",
  child: "Child",
  teen: "Teen",
  adult: "Adult",
};

const emptyUpgrades = (): Record<UpgradeId, number> => ({
  autoWinder: 0,
  warmLamp: 0,
  gearSnacks: 0,
});

const freshSave = (): SaveState => ({
  selectedEgg: null,
  hatched: false,
  stage: 0,
  hatch: 0,
  growth: 0,
  bolts: 0,
  upgrades: emptyUpgrades(),
  lastSeen: Date.now(),
});

function readSave(): SaveState {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) {
    return freshSave();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    return {
      ...freshSave(),
      ...parsed,
      upgrades: {
        ...emptyUpgrades(),
        ...(parsed.upgrades ?? {}),
      },
      stage: parsed.stage === 2 || parsed.stage === 1 ? parsed.stage : 0,
      selectedEgg:
        typeof parsed.selectedEgg === "number" && EGGS[parsed.selectedEgg]
          ? parsed.selectedEgg
          : null,
    };
  } catch {
    return freshSave();
  }
}

function formatAmount(value: number): string {
  if (value < 1000) {
    return Math.floor(value).toString();
  }

  const units = ["k", "m", "b"];
  let scaled = value;
  let index = -1;
  while (scaled >= 1000 && index < units.length - 1) {
    scaled /= 1000;
    index += 1;
  }

  return `${scaled.toFixed(scaled >= 10 ? 1 : 2)}${units[index]}`;
}

function upgradeCost(def: UpgradeDef, level: number): number {
  return Math.floor(def.baseCost * Math.pow(def.scale, level));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

class MachinamonScene extends Phaser.Scene {
  private save: SaveState = freshSave();
  private activeSprite?: Phaser.GameObjects.Sprite;
  private mainProgress?: Phaser.GameObjects.Graphics;
  private mainProgressLabel?: Phaser.GameObjects.Text;
  private boltsText?: Phaser.GameObjects.Text;
  private stageText?: Phaser.GameObjects.Text;
  private offlineText?: Phaser.GameObjects.Text;
  private upgradeUi: UpgradeUi[] = [];
  private autosaveTimer = 0;
  private hatchFlash?: Phaser.GameObjects.Rectangle;

  constructor() {
    super("machinamon");
  }

  preload(): void {
    this.load.spritesheet("eggs", "/assets/sprites/eggs.png", {
      frameWidth: 128,
      frameHeight: 128,
    });
    this.load.spritesheet("rivetot", "/assets/sprites/rivetot.png", {
      frameWidth: 192,
      frameHeight: 144,
    });
  }

  create(): void {
    this.cameras.main.setRoundPixels(true);
    this.createAnimations();
    this.save = readSave();
    const offlineSeconds = this.applyOfflineProgress();

    this.drawScene();
    if (offlineSeconds > 60 && this.offlineText) {
      this.offlineText.setText(`+${formatAmount(this.previewOfflineBolts(offlineSeconds))} bolts while away`);
    }

    this.time.addEvent({
      delay: 250,
      loop: true,
      callback: () => {
        this.advance(0.25);
        this.refreshHud();
      },
    });
  }

  private createAnimations(): void {
    for (let egg = 0; egg < EGGS.length; egg += 1) {
      const base = egg * 4;
      this.anims.create({
        key: `egg-${egg}-idle`,
        frames: [
          { key: "eggs", frame: base },
          { key: "eggs", frame: base + 1 },
          { key: "eggs", frame: base },
          { key: "eggs", frame: base + 2 },
        ],
        frameRate: 3,
        repeat: -1,
      });
      this.anims.create({
        key: `egg-${egg}-shake`,
        frames: [
          { key: "eggs", frame: base + 1 },
          { key: "eggs", frame: base + 2 },
          { key: "eggs", frame: base + 1 },
          { key: "eggs", frame: base + 3 },
        ],
        frameRate: 9,
        repeat: 1,
      });
    }

    for (let stage = 0; stage < 3; stage += 1) {
      const base = stage * 4;
      this.anims.create({
        key: `rivetot-${stage}-idle`,
        frames: [
          { key: "rivetot", frame: base },
          { key: "rivetot", frame: base + 1 },
          { key: "rivetot", frame: base },
          { key: "rivetot", frame: base + 2 },
        ],
        frameRate: 4,
        repeat: -1,
      });
      this.anims.create({
        key: `rivetot-${stage}-happy`,
        frames: [
          { key: "rivetot", frame: base + 3 },
          { key: "rivetot", frame: base + 1 },
          { key: "rivetot", frame: base + 3 },
        ],
        frameRate: 8,
        repeat: 0,
      });
    }
  }

  private drawScene(): void {
    this.children.removeAll();
    this.upgradeUi = [];
    this.activeSprite = undefined;
    this.mainProgress = undefined;
    this.hatchFlash = undefined;

    this.drawBackground();
    this.addTitle();

    if (this.save.selectedEgg === null) {
      this.drawEggPicker();
    } else {
      this.drawNursery();
    }
  }

  private drawBackground(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0x162f33, 0x1a3b3e, 0x11181b, 0x1b1814, 1);
    g.fillRect(0, 0, WIDTH, HEIGHT);

    g.lineStyle(1, 0x2f5a54, 0.32);
    for (let x = 0; x < WIDTH; x += 32) {
      g.lineBetween(x, 0, x, HEIGHT);
    }
    for (let y = 0; y < HEIGHT; y += 32) {
      g.lineBetween(0, y, WIDTH, y);
    }

    g.fillStyle(0x34231c, 1);
    g.fillRect(0, 410, WIDTH, 130);
    g.fillStyle(0x5f3c25, 1);
    g.fillRect(0, 410, WIDTH, 10);
    g.lineStyle(2, 0x9d6840, 1);
    g.lineBetween(0, 420, WIDTH, 420);

    for (let x = 18; x < WIDTH; x += 54) {
      g.fillStyle(0x172326, 0.8);
      g.fillRect(x, 428, 30, 6);
    }
  }

  private addTitle(): void {
    this.add
      .text(28, 22, "Machinamon", {
        fontFamily: "monospace",
        fontSize: "32px",
        color: "#ffe1a3",
        stroke: "#25130d",
        strokeThickness: 6,
      })
      .setResolution(2);

    this.add
      .text(31, 59, "idle workshop", {
        fontFamily: "monospace",
        fontSize: "13px",
        color: "#8bdac9",
      })
      .setResolution(2);
  }

  private drawEggPicker(): void {
    this.add
      .text(WIDTH / 2, 106, "Choose an Egg", {
        fontFamily: "monospace",
        fontSize: "24px",
        color: "#f7f1d0",
        stroke: "#25130d",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setResolution(2);

    const startX = 130;
    const gap = 176;
    EGGS.forEach((egg, index) => {
      const x = startX + gap * index;
      const base = index * 4;
      this.drawPedestal(x, 330, egg.tint);

      const sprite = this.add
        .sprite(x, 270, "eggs", base)
        .setScale(1.7)
        .setInteractive({ useHandCursor: true });
      sprite.play(`egg-${index}-idle`);

      const label = this.add
        .text(x, 379, egg.name, {
          fontFamily: "monospace",
          fontSize: "14px",
          color: "#f8e9bd",
          align: "center",
          wordWrap: { width: 138 },
        })
        .setOrigin(0.5, 0)
        .setResolution(2);

      const trait = this.add
        .text(x, 422, egg.trait, {
          fontFamily: "monospace",
          fontSize: "12px",
          color: "#8bdac9",
        })
        .setOrigin(0.5, 0)
        .setResolution(2);

      const choose = () => {
        this.save.selectedEgg = index;
        this.save.lastSeen = Date.now();
        this.persist();
        this.drawScene();
      };

      sprite.on("pointerdown", choose);
      label.setInteractive({ useHandCursor: true }).on("pointerdown", choose);
      trait.setInteractive({ useHandCursor: true }).on("pointerdown", choose);
      sprite.on("pointerover", () => {
        this.tweens.add({
          targets: sprite,
          y: 258,
          duration: 130,
          ease: "Sine.easeOut",
        });
      });
      sprite.on("pointerout", () => {
        this.tweens.add({
          targets: sprite,
          y: 270,
          duration: 130,
          ease: "Sine.easeIn",
        });
      });
    });
  }

  private drawPedestal(x: number, y: number, tint: number): void {
    const g = this.add.graphics();
    g.fillStyle(0x120d0c, 0.46);
    g.fillEllipse(x, y + 26, 112, 22);
    g.fillStyle(0x211819, 1);
    g.fillRoundedRect(x - 54, y - 4, 108, 44, 8);
    g.lineStyle(2, tint, 1);
    g.strokeRoundedRect(x - 54, y - 4, 108, 44, 8);
    g.fillStyle(0x3d2f2d, 1);
    g.fillRect(x - 42, y + 8, 84, 10);
  }

  private drawNursery(): void {
    this.drawTopHud();
    this.drawMachineBay();

    if (this.save.hatched) {
      this.drawRivetot();
    } else {
      this.drawActiveEgg();
    }

    this.drawPrimaryButton();
    this.drawProgress();
    this.drawUpgrades();
    this.refreshHud();
  }

  private drawTopHud(): void {
    this.boltsText = this.add
      .text(690, 28, "", {
        fontFamily: "monospace",
        fontSize: "18px",
        color: "#f7f1d0",
        stroke: "#120d0c",
        strokeThickness: 4,
      })
      .setResolution(2);

    this.stageText = this.add
      .text(690, 58, "", {
        fontFamily: "monospace",
        fontSize: "14px",
        color: "#8bdac9",
      })
      .setResolution(2);

    this.makeSmallButton(834, 34, 84, 30, "Reset", () => {
      localStorage.removeItem(SAVE_KEY);
      this.save = freshSave();
      this.drawScene();
    });

    this.offlineText = this.add
      .text(WIDTH / 2, 94, "", {
        fontFamily: "monospace",
        fontSize: "13px",
        color: "#ffe1a3",
      })
      .setOrigin(0.5)
      .setResolution(2);
  }

  private drawMachineBay(): void {
    const g = this.add.graphics();
    g.fillStyle(0x0d1719, 0.9);
    g.fillRoundedRect(286, 112, 388, 292, 8);
    g.lineStyle(2, 0x5baea0, 0.78);
    g.strokeRoundedRect(286, 112, 388, 292, 8);

    g.fillStyle(0x7f5334, 1);
    g.fillRoundedRect(350, 346, 260, 54, 8);
    g.lineStyle(2, 0xd59d5d, 1);
    g.strokeRoundedRect(350, 346, 260, 54, 8);

    g.fillStyle(0x181314, 0.58);
    g.fillEllipse(WIDTH / 2, 339, 250, 38);

    for (let i = 0; i < 4; i += 1) {
      g.fillStyle(i % 2 === 0 ? 0x223b3b : 0x2e4a45, 1);
      g.fillRect(318 + i * 82, 130, 44, 12);
      g.fillStyle(0xd59d5d, 1);
      g.fillCircle(340 + i * 82, 136, 3);
    }
  }

  private drawActiveEgg(): void {
    const eggIndex = this.save.selectedEgg ?? 0;
    const egg = EGGS[eggIndex];
    const frame = this.save.hatch > HATCH_GOAL * 0.75 ? eggIndex * 4 + 3 : eggIndex * 4;

    this.activeSprite = this.add.sprite(WIDTH / 2, 278, "eggs", frame).setScale(2.05);
    if (this.save.hatch <= HATCH_GOAL * 0.75) {
      this.activeSprite.play(`egg-${eggIndex}-idle`);
    }

    this.add
      .text(WIDTH / 2, 146, egg.name, {
        fontFamily: "monospace",
        fontSize: "18px",
        color: "#f7f1d0",
        stroke: "#120d0c",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setResolution(2);
  }

  private drawRivetot(): void {
    const stage = this.save.stage;
    const scale = stage === 0 ? 1.75 : stage === 1 ? 1.65 : 1.55;
    this.activeSprite = this.add.sprite(WIDTH / 2, 276, "rivetot", stage * 4).setScale(scale);
    this.activeSprite.play(`rivetot-${stage}-idle`);

    this.add
      .text(WIDTH / 2, 146, "Rivetot", {
        fontFamily: "monospace",
        fontSize: "20px",
        color: "#f7f1d0",
        stroke: "#120d0c",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setResolution(2);

    this.tweens.add({
      targets: this.activeSprite,
      y: this.activeSprite.y - 5,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  private drawPrimaryButton(): void {
    const label = this.save.hatched ? "Wind Up" : "Tune Egg";
    this.makeButton(WIDTH / 2 - 76, 436, 152, 44, label, () => this.primaryAction(), true);
  }

  private drawProgress(): void {
    const g = this.add.graphics();
    g.fillStyle(0x100c0b, 1);
    g.fillRoundedRect(330, 386, 300, 22, 6);
    g.lineStyle(2, 0x9d6840, 1);
    g.strokeRoundedRect(330, 386, 300, 22, 6);

    this.mainProgress = this.add.graphics();
    this.mainProgressLabel = this.add
      .text(WIDTH / 2, 397, "", {
        fontFamily: "monospace",
        fontSize: "12px",
        color: "#fff6d6",
      })
      .setOrigin(0.5)
      .setResolution(2);
  }

  private drawUpgrades(): void {
    UPGRADES.forEach((def, index) => {
      const x = 78 + index * 292;
      const y = 462;
      const bg = this.add.graphics();
      const label = this.add
        .text(x + 18, y + 13, "", {
          fontFamily: "monospace",
          fontSize: "14px",
          color: "#f7f1d0",
          wordWrap: { width: 222 },
        })
        .setResolution(2);
      const zone = this.add.zone(x, y, 254, 58).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on("pointerdown", () => this.buyUpgrade(def.id));
      this.upgradeUi.push({ def, bg, label, zone });
    });
  }

  private makeButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    action: () => void,
    enabled: boolean,
  ): void {
    const bg = this.add.graphics();
    const draw = (hover = false) => {
      bg.clear();
      bg.fillStyle(enabled ? (hover ? 0xd89a52 : 0xb8733a) : 0x49382f, 1);
      bg.fillRoundedRect(x, y, width, height, 8);
      bg.lineStyle(2, enabled ? 0xffd27a : 0x6f6053, 1);
      bg.strokeRoundedRect(x, y, width, height, 8);
      bg.fillStyle(0x3d2618, 0.5);
      bg.fillRect(x + 8, y + height - 10, width - 16, 4);
    };

    draw();
    const text = this.add
      .text(x + width / 2, y + height / 2, label, {
        fontFamily: "monospace",
        fontSize: "16px",
        color: enabled ? "#fff5cf" : "#9b8c7b",
      })
      .setOrigin(0.5)
      .setResolution(2);

    const zone = this.add.zone(x, y, width, height).setOrigin(0);
    if (enabled) {
      zone.setInteractive({ useHandCursor: true });
      zone.on("pointerover", () => draw(true));
      zone.on("pointerout", () => draw(false));
      zone.on("pointerdown", () => {
        text.setY(y + height / 2 + 2);
        this.time.delayedCall(80, () => text.setY(y + height / 2));
        action();
      });
    }
  }

  private makeSmallButton(x: number, y: number, width: number, height: number, label: string, action: () => void): void {
    const bg = this.add.graphics();
    bg.fillStyle(0x1f2d2f, 1);
    bg.fillRoundedRect(x, y, width, height, 6);
    bg.lineStyle(2, 0x5baea0, 1);
    bg.strokeRoundedRect(x, y, width, height, 6);
    this.add
      .text(x + width / 2, y + height / 2, label, {
        fontFamily: "monospace",
        fontSize: "13px",
        color: "#d7f8ee",
      })
      .setOrigin(0.5)
      .setResolution(2);
    this.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true }).on("pointerdown", action);
  }

  private refreshHud(): void {
    if (!this.boltsText || !this.stageText || !this.mainProgress || !this.mainProgressLabel) {
      return;
    }

    this.boltsText.setText(`Bolts ${formatAmount(this.save.bolts)}`);
    const lifeStage = this.currentLifeStage();
    this.stageText.setText(`${STAGE_NAMES[lifeStage]} · ${this.productionRate().toFixed(1)}/s`);

    const progress = this.save.hatched
      ? this.stageProgress()
      : clamp(this.save.hatch / HATCH_GOAL, 0, 1);
    const fillWidth = Math.floor(292 * progress);
    this.mainProgress.clear();
    this.mainProgress.fillStyle(this.save.hatched ? 0x62d689 : 0xffcf6a, 1);
    this.mainProgress.fillRoundedRect(334, 390, fillWidth, 14, 4);

    if (this.save.hatched) {
      const label = this.save.stage === 2 ? "Adult sync" : `Growth ${Math.floor(progress * 100)}%`;
      this.mainProgressLabel.setText(label);
    } else {
      this.mainProgressLabel.setText(`Hatch ${Math.floor(progress * 100)}%`);
      const eggIndex = this.save.selectedEgg ?? 0;
      if (
        this.activeSprite &&
        this.save.hatch > HATCH_GOAL * 0.76 &&
        Number(this.activeSprite.frame.name) !== eggIndex * 4 + 3
      ) {
        this.activeSprite.stop();
        this.activeSprite.setFrame(eggIndex * 4 + 3);
      }
    }

    this.upgradeUi.forEach((ui) => {
      const level = this.save.upgrades[ui.def.id];
      const cost = upgradeCost(ui.def, level);
      const canBuy = this.save.bolts >= cost;
      ui.bg.clear();
      ui.bg.fillStyle(canBuy ? 0x203330 : 0x171b1c, 1);
      ui.bg.fillRoundedRect(ui.zone.x, ui.zone.y, 254, 58, 8);
      ui.bg.lineStyle(2, canBuy ? 0x8bdac9 : 0x4b4e49, 1);
      ui.bg.strokeRoundedRect(ui.zone.x, ui.zone.y, 254, 58, 8);
      ui.label.setText(`${ui.def.name} Lv ${level}\n${ui.def.note} · ${formatAmount(cost)}`);
      ui.label.setColor(canBuy ? "#f7f1d0" : "#908b7d");
    });
  }

  private primaryAction(): void {
    if (this.save.selectedEgg === null) {
      return;
    }

    const egg = EGGS[this.save.selectedEgg];
    const pulse = 1 + this.save.upgrades.gearSnacks * 0.08;

    if (this.save.hatched) {
      this.save.bolts += (3 + this.save.stage * 1.8) * egg.boltMod * pulse;
      this.save.growth += (5 + this.save.upgrades.gearSnacks * 1.2) * egg.growthMod;
      this.playRivetotHappy();
      this.checkEvolution();
    } else {
      this.save.hatch += (6 + this.save.upgrades.warmLamp * 1.25) * egg.hatchMod;
      this.save.bolts += 1 + this.save.upgrades.autoWinder * 0.25;
      this.playEggShake();
      this.checkHatch();
    }

    this.popFloatingText(this.save.hatched ? "+bolts" : "+heat");
    this.persistSoon();
    this.refreshHud();
  }

  private playEggShake(): void {
    const eggIndex = this.save.selectedEgg ?? 0;
    if (!this.activeSprite) {
      return;
    }

    this.activeSprite.play(`egg-${eggIndex}-shake`, true);
    this.activeSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (!this.save.hatched && this.activeSprite) {
        if (this.save.hatch > HATCH_GOAL * 0.75) {
          this.activeSprite.setFrame(eggIndex * 4 + 3);
        } else {
          this.activeSprite.play(`egg-${eggIndex}-idle`, true);
        }
      }
    });
  }

  private playRivetotHappy(): void {
    if (!this.activeSprite) {
      return;
    }
    const stage = this.save.stage;
    this.activeSprite.play(`rivetot-${stage}-happy`, true);
    this.activeSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      this.activeSprite?.play(`rivetot-${stage}-idle`, true);
    });
  }

  private popFloatingText(text: string): void {
    const label = this.add
      .text(WIDTH / 2 + 70, 220, text, {
        fontFamily: "monospace",
        fontSize: "14px",
        color: "#ffe1a3",
        stroke: "#120d0c",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setResolution(2);

    this.tweens.add({
      targets: label,
      y: label.y - 34,
      alpha: 0,
      duration: 650,
      ease: "Sine.easeOut",
      onComplete: () => label.destroy(),
    });
  }

  private buyUpgrade(id: UpgradeId): void {
    const def = UPGRADES.find((upgrade) => upgrade.id === id);
    if (!def) {
      return;
    }

    const level = this.save.upgrades[id];
    const cost = upgradeCost(def, level);
    if (this.save.bolts < cost) {
      this.popFloatingText("need bolts");
      return;
    }

    this.save.bolts -= cost;
    this.save.upgrades[id] += 1;
    this.popFloatingText(`${def.name}+`);
    this.persistSoon();
    this.refreshHud();
  }

  private advance(seconds: number): void {
    if (this.save.selectedEgg === null) {
      return;
    }

    if (this.save.hatched) {
      this.save.bolts += this.productionRate() * seconds;
      this.save.growth += this.growthRate() * seconds;
      this.checkEvolution();
    } else {
      this.save.hatch += this.hatchRate() * seconds;
      this.save.bolts += this.incubationBoltRate() * seconds;
      this.checkHatch();
    }

    this.autosaveTimer += seconds;
    if (this.autosaveTimer > 4) {
      this.autosaveTimer = 0;
      this.persist();
    }
  }

  private checkHatch(): void {
    if (this.save.hatched || this.save.hatch < HATCH_GOAL) {
      return;
    }

    this.save.hatched = true;
    this.save.hatch = HATCH_GOAL;
    this.save.stage = 0;
    this.save.growth = 0;
    this.persist();
    this.flashHatch();
  }

  private flashHatch(): void {
    this.hatchFlash = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xfff1bd, 0);
    this.tweens.add({
      targets: this.hatchFlash,
      alpha: 0.88,
      duration: 120,
      yoyo: true,
      hold: 80,
      onComplete: () => {
        this.drawScene();
      },
    });
  }

  private checkEvolution(): void {
    if (!this.save.hatched) {
      return;
    }

    const oldStage = this.save.stage;
    if (this.save.growth >= ADULT_GOAL) {
      this.save.stage = 2;
    } else if (this.save.growth >= TEEN_GOAL) {
      this.save.stage = 1;
    }

    if (this.save.stage !== oldStage) {
      this.persist();
      this.drawScene();
      this.popFloatingText(this.save.stage === 1 ? "Teen!" : "Adult!");
    }
  }

  private applyOfflineProgress(): number {
    const now = Date.now();
    const elapsed = clamp((now - this.save.lastSeen) / 1000, 0, 8 * 60 * 60);
    this.save.lastSeen = now;

    if (elapsed <= 2 || this.save.selectedEgg === null) {
      this.persist();
      return elapsed;
    }

    if (this.save.hatched) {
      this.save.bolts += this.productionRate() * elapsed;
      this.save.growth += this.growthRate() * elapsed;
      this.checkEvolution();
    } else {
      this.save.hatch += this.hatchRate() * elapsed;
      this.save.bolts += this.incubationBoltRate() * elapsed;
      if (this.save.hatch >= HATCH_GOAL) {
        this.save.hatched = true;
        this.save.hatch = HATCH_GOAL;
        this.save.stage = 0;
        this.save.growth = 0;
      }
    }

    this.persist();
    return elapsed;
  }

  private previewOfflineBolts(seconds: number): number {
    if (this.save.selectedEgg === null) {
      return 0;
    }
    return (this.save.hatched ? this.productionRate() : this.incubationBoltRate()) * seconds;
  }

  private currentLifeStage(): LifeStage {
    if (!this.save.hatched) {
      return "egg";
    }
    return this.save.stage === 0 ? "child" : this.save.stage === 1 ? "teen" : "adult";
  }

  private selectedEgg(): EggDef {
    return EGGS[this.save.selectedEgg ?? 0];
  }

  private hatchRate(): number {
    const egg = this.selectedEgg();
    return (0.32 + this.save.upgrades.warmLamp * 0.18 + this.save.upgrades.autoWinder * 0.08) * egg.hatchMod;
  }

  private incubationBoltRate(): number {
    return 0.05 + this.save.upgrades.autoWinder * 0.13;
  }

  private productionRate(): number {
    if (this.save.selectedEgg === null) {
      return 0;
    }
    const egg = this.selectedEgg();
    const stageBoost = 1 + this.save.stage * 0.9;
    return (0.55 + this.save.upgrades.autoWinder * 0.36) * egg.boltMod * stageBoost;
  }

  private growthRate(): number {
    if (!this.save.hatched) {
      return 0;
    }
    const egg = this.selectedEgg();
    return (0.42 + this.save.upgrades.gearSnacks * 0.28) * egg.growthMod;
  }

  private stageProgress(): number {
    if (this.save.stage === 2) {
      return 1;
    }

    const lower = this.save.stage === 0 ? 0 : TEEN_GOAL;
    const upper = this.save.stage === 0 ? TEEN_GOAL : ADULT_GOAL;
    return clamp((this.save.growth - lower) / (upper - lower), 0, 1);
  }

  private persistSoon(): void {
    this.save.lastSeen = Date.now();
    this.time.delayedCall(250, () => this.persist());
  }

  private persist(): void {
    this.save.lastSeen = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: "#091014",
  pixelArt: true,
  roundPixels: true,
  scene: [MachinamonScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
});
