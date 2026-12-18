import { Knife } from './Knife.js';
import * as T from '../../vendor/three.module.js';
import { WEAPONS, HITBOX } from '../config.js';
import { getModeRules } from '../systems/Rules.js';
import {
  createScCsgoGunViewModel,
  createScCsgoUtilityViewModel,
  preloadGunAudio,
} from './guns/ScCsgoGunViewModel.js';
import {
  getGunConfig,
  getActiveGunSkin,
  SC_UTILITY_CATALOG,
} from './guns/ScCsgoGunCatalog.js';
import { CS2_VIEWMODEL_FOV_Y } from './knives/scscgoknives/ScCsgoRig.js';
import {
  createViewmodelLightState,
  resetViewmodelLightState,
  syncViewmodelWorldLighting,
} from './knives/scscgoknives/ScCsgoWorldLighting.js';
import { addGrenade, consumeGrenade, defaultPistolForTeam } from '../modes/Economy.js';

const VM_HALF_TAN = Math.tan((CS2_VIEWMODEL_FOV_Y * Math.PI) / 360);

export class Sniper {
  constructor(g) {
    this.g = g;
    this.ray = new T.Raycaster();
    this.dir = new T.Vector3();
    this.hits = [];
    this.group = new T.Group();
    g.camera.add(this.group);

    this.rig = new T.Group();
    this.group.add(this.rig);

    this.flash = new T.Mesh(
      new T.ConeGeometry(0.055, 0.2, 6),
      new T.MeshBasicMaterial({
        color: 0xffe4a1,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    );
    this.flash.rotation.x = -Math.PI / 2;
    this.flash.position.set(0.16, -0.10, -1.05);
    this.group.add(this.flash);
    this.flash.visible = false;

    this.boltAnchor = new T.Object3D();
    this.boltAnchor.position.set(0.22, -0.14, -0.42);
    this.group.add(this.boltAnchor);

    this.muzzle = new T.Vector3();
    this.sway = new T.Vector2();
    this._lightState = createViewmodelLightState();
    this._vmCache = new Map();
    this.gunAsset = null;
    this.wasScoped = false;

    this.activeSlot = 1; // 1 Primary, 2 Pistol, 3 Knife, 4 Grenade, 5 C4
    this.lastCombatSlot = 1;
    this.slots = {
      1: null, // { id, ammo, reserve }
      2: null, // { id, ammo, reserve }
    };
    this.grenades = [];
    this.activeGrenadeIdx = 0;
    this.zoomStage = 0; // 0, 1, 2
    this.sprayKick = 0;
    this.plantProgress = 0;
    this.defuseProgress = 0;
    this.isPlanting = false;
    this.isDefusing = false;
    this._pinPulled = false;
    this._throwAnimLeft = 0;
    this._pendingThrowSwap = null;

    this.knife = new Knife(g);
    this.reset();
  }

  _clearVmCache() {
    for (const vm of this._vmCache.values()) {
      if (vm.root?.parent) vm.root.parent.remove(vm.root);
      vm.dispose?.();
    }
    this._vmCache.clear();
    this.gunAsset = null;
  }

  _obtainViewmodel(kind, id) {
    const skin = kind === 'gun' ? getActiveGunSkin(this.g.profile.data, id) : 'default';
    const key = `${kind}:${id}:${skin}`;
    if (this._vmCache.has(key)) return this._vmCache.get(key);
    const vm =
      kind === 'gun'
        ? createScCsgoGunViewModel(id, skin, { includeArms: true, placement: 'viewmodel' })
        : createScCsgoUtilityViewModel(id, { includeArms: true, placement: 'viewmodel' });
    this._vmCache.set(key, vm);
    if (kind === 'gun') preloadGunAudio(id, this.g.audio);
    return vm;
  }

  _mountActiveAsset(kind, id) {
    const nextVm = this._obtainViewmodel(kind, id);
    if (this.gunAsset && this.gunAsset !== nextVm) {
      if (this.gunAsset.root?.parent) this.rig.remove(this.gunAsset.root);
    }
    this.gunAsset = nextVm;
    if (nextVm.root.parent !== this.rig) this.rig.add(nextVm.root);
    resetViewmodelLightState(this._lightState);
  }

  reset(defusalRoundReset = false) {
    const g = this.g;
    const mode = g.match?.mode;
    const isDefusal = getModeRules(mode).defusal;
    const team = g.player?.team || 't';

    this.inspectLeft = 0;
    this.inspectDuration = 4.2;
    this.cooldown = 0;
    this.reloadLeft = 0;
    this.kick = 0;
    this.sprayKick = 0;
    this.shotAge = 10;
    this.boltBackPlayed = true;
    this.boltFwdPlayed = true;
    this.reloadStage = 0;
    this.adsBlend = 0;
    this.zoomStage = 0;
    this.wasScoped = false;
    this.plantProgress = 0;
    this.defuseProgress = 0;
    this.isPlanting = false;
    this.isDefusing = false;
    this._pinPulled = false;
    this._throwAnimLeft = 0;
    this._pendingThrowSwap = null;
    this.knife?.reset();

    if (!defusalRoundReset || !isDefusal) {
      const defPistol = defaultPistolForTeam(team);
      if (isDefusal) {
        this.slots[1] = null;
        this.slots[2] = { id: defPistol, ammo: WEAPONS[defPistol].mag, reserve: WEAPONS[defPistol].reserve };
        this.grenades = [];
      } else {
        const type = g.profile.data.weapon || 'ak47';
        const w = WEAPONS[type] || WEAPONS.ak47;
        this.slots[1] = { id: type, ammo: w.mag, reserve: w.reserve };
        this.slots[2] = { id: 'deagle', ammo: WEAPONS.deagle.mag, reserve: WEAPONS.deagle.reserve };
        this.grenades = [];
      }
      this.activeGrenadeIdx = 0;
    } else {
      // Between CS2 rounds: refill surviving gun reserves cleanly, ensure default pistol exists
      const defPistol = defaultPistolForTeam(team);
      if (!this.slots[2]) {
        this.slots[2] = { id: defPistol, ammo: WEAPONS[defPistol].mag, reserve: WEAPONS[defPistol].reserve };
      } else {
        const sp = WEAPONS[this.slots[2].id];
        this.slots[2].ammo = sp.mag;
        this.slots[2].reserve = sp.reserve;
      }
      if (this.slots[1]) {
        const sp = WEAPONS[this.slots[1].id];
        this.slots[1].ammo = sp.mag;
        this.slots[1].reserve = sp.reserve;
      }
    }

    const startSlot = this.slots[1] ? 1 : 2;
    this.switchSlot(startSlot, true);
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
  }

  giveWeapon(weaponId) {
    const spec = WEAPONS[weaponId];
    if (!spec) return false;
    const slot = spec.slot === 2 ? 2 : 1;
    const old = this.slots[slot];
    if (old && old.id !== weaponId && this.g.match?.phase !== 'freeze') {
      this.g.utility?.dropWeapon(old.id, old.ammo, old.reserve, this.g.player.pos, new T.Vector3());
    }
    this.slots[slot] = { id: weaponId, ammo: spec.mag, reserve: spec.reserve };
    this.switchSlot(slot, false);
    return true;
  }

  giveGrenade(id) {
    const ok = addGrenade(this.grenades, id);
    if (ok && this.g.audio) {
      const s = SC_UTILITY_CATALOG[id]?.sounds?.draw;
      if (s) this.g.audio.playSample?.(s, 0.35);
    }
    return ok;
  }

  syncSlotInventory() {
    if (this.activeSlot === 5 && !this.g.player?.hasC4) {
      this.switchSlot(this.slots[1] ? 1 : 2, true);
    }
    if (this.activeSlot === 4 && !this.grenades.length) {
      this.switchSlot(this.slots[1] ? 1 : 2, true);
    }
  }

  getActiveWeaponId() {
    if (this.activeSlot === 1 && this.slots[1]) return this.slots[1].id;
    if (this.activeSlot === 2 && this.slots[2]) return this.slots[2].id;
    return this.slots[1]?.id || this.slots[2]?.id || this.g.profile.data.weapon || 'ak47';
  }

  getActiveGrenade() {
    if (!this.grenades.length) return null;
    if (this.activeGrenadeIdx >= this.grenades.length) this.activeGrenadeIdx = 0;
    return this.grenades[this.activeGrenadeIdx];
  }

  switchSlot(slot, silent = false) {
    const g = this.g;
    if (slot === 1 && !this.slots[1]) return false;
    if (slot === 2 && !this.slots[2]) return false;
    if (slot === 4 && !this.grenades.length) return false;
    if (slot === 5 && !g.player?.hasC4) return false;

    if (this.activeSlot !== slot && (this.activeSlot === 1 || this.activeSlot === 2 || this.activeSlot === 3)) {
      this.lastCombatSlot = this.activeSlot;
    }

    if (slot === 4 && this.activeSlot === 4 && this.grenades.length > 1) {
      this.activeGrenadeIdx = (this.activeGrenadeIdx + 1) % this.grenades.length;
    }

    this.activeSlot = slot;
    this.melee = slot === 3;
    this.reloadLeft = 0;
    this.inspectLeft = 0;
    this.zoomStage = 0;
    this._pinPulled = false;
    this._throwAnimLeft = 0;
    this._pendingThrowSwap = null;
    if (g.player) g.player.ads = false;
    this.adsBlend = 0;

    if (slot === 1 || slot === 2) {
      const entry = this.slots[slot];
      const spec = WEAPONS[entry.id];
      this.spec = spec;
      this.gunCfg = getGunConfig(entry.id);
      this.ammo = entry.ammo;
      this.reserve = entry.reserve;
      this.reloadDuration = spec.reload;
      this._mountActiveAsset('gun', entry.id);
      this.swapDuration = Math.min(0.85, this.gunAsset?.getDuration('draw') || 0.65);
      this.swapLeft = silent ? 0 : this.swapDuration;
      if (!silent && this.gunCfg?.sounds?.draw) g.audio.playSample?.(this.gunCfg.sounds.draw, 0.55);
    } else if (slot === 3) {
      this.spec = this.slots[1] ? WEAPONS[this.slots[1].id] : WEAPONS[this.slots[2]?.id || 'glock18'];
      this.swapDuration = this.knife.getDrawDuration();
      this.swapLeft = silent ? 0 : this.swapDuration;
      if (!silent) g.audio.play('bolt', 0.35);
    } else if (slot === 4) {
      const gr = this.getActiveGrenade();
      const cfg = SC_UTILITY_CATALOG[gr.id];
      this._mountActiveAsset('util', gr.id);
      this.swapDuration = Math.min(0.65, this.gunAsset?.getDuration('draw') || 0.5);
      this.swapLeft = silent ? 0 : this.swapDuration;
      if (!silent && cfg?.sounds?.draw) g.audio.playSample?.(cfg.sounds.draw, 0.45);
    } else if (slot === 5) {
      this._mountActiveAsset('util', 'c4');
      this.swapDuration = Math.min(0.75, this.gunAsset?.getDuration('draw') || 0.55);
      this.swapLeft = silent ? 0 : this.swapDuration;
      if (!silent) g.audio.playSample?.(SC_UTILITY_CATALOG.c4.sounds.draw, 0.5);
    }
    return true;
  }

  _persistActiveAmmo() {
    if ((this.activeSlot === 1 || this.activeSlot === 2) && this.slots[this.activeSlot]) {
      this.slots[this.activeSlot].ammo = this.ammo;
      this.slots[this.activeSlot].reserve = this.reserve;
    }
  }

  dropCurrentWeapon() {
    const g = this.g;
    if (!g.player?.alive || !getModeRules(g.match?.mode).defusal) return;
    if (this.activeSlot === 5 && g.player.hasC4 && !g.utility?.c4Planted) {
      g.player.hasC4 = false;
      g.player._justDroppedC4 = true;
      setTimeout(() => { if (g.player) g.player._justDroppedC4 = false; }, 750);
      g.utility?.dropC4(g.player.pos);
      this.switchSlot(this.slots[1] ? 1 : 2, false);
      return;
    }
    if ((this.activeSlot === 1 || this.activeSlot === 2) && this.slots[this.activeSlot]) {
      // Cannot drop the only pistol if no primary and no other weapon? In CS2 you can drop anything! Keep knife!
      const drop = this.slots[this.activeSlot];
      const fDir = new T.Vector3();
      g.camera.getWorldDirection(fDir).multiplyScalar(6.5);
      g.utility?.dropWeapon(drop.id, drop.ammo, drop.reserve, g.player.pos, fDir);
      this.slots[this.activeSlot] = null;
      this.switchSlot(this.activeSlot === 1 && this.slots[2] ? 2 : 3, false);
    }
  }

  pickupNearestWeapon() {
    const g = this.g;
    if (!g.player?.alive || !g.utility) return false;
    const d = g.utility.nearestPickup(g.player.pos, 2.8);
    if (!d) return false;
    const slot = d.slot === 2 ? 2 : 1;
    const old = this.slots[slot];
    if (old) {
      g.utility.dropWeapon(old.id, old.ammo, old.reserve, g.player.pos, new T.Vector3());
    }
    g.utility.takePickup(d);
    this.slots[slot] = { id: d.weaponId, ammo: d.ammo, reserve: d.reserve };
    this.switchSlot(slot, false);
    return true;
  }

  setSkin(skinId) {
    if (this.activeSlot <= 2) this.gunAsset?.setFinish?.(skinId);
  }

  _syncViewmodelProjection() {
    const camFov = Number.isFinite(this.g.camera?.fov) ? this.g.camera.fov : 90;
    const camHalfTan = Math.tan((camFov * Math.PI) / 360);
    const xyScale = camHalfTan / VM_HALF_TAN;
    this.rig.scale.set(xyScale, xyScale, 1);
  }

  reload() {
    if (
      this.activeSlot > 2 ||
      this.reloadLeft ||
      this.ammo === this.spec.mag ||
      !this.reserve ||
      !this.g.player.alive
    )
      return;
    this.inspectLeft = 0;
    this.zoomStage = 0;
    this.g.player.ads = false;
    this.reloadLeft = this.spec.reload * (this.g.match?.upgrades?.reload || 1);
    this.reloadDuration = this.reloadLeft;
    this.reloadStage = 0;
    if (this.gunCfg?.sounds?.clipOut) {
      this.g.audio.playSample?.(this.gunCfg.sounds.clipOut, 0.72);
    } else {
      this.g.audio.play('reload');
    }
  }

  _playerInBombsite() {
    const g = this.g;
    if (!g.world?.bombsites?.length) return null;
    const p = g.player.pos;
    for (const s of g.world.bombsites) {
      if (s.hulls?.length) {
        for (const h of s.hulls) {
          if (
            p.x >= h.minX - 0.5 && p.x <= h.maxX + 0.5 &&
            p.y >= h.minY - 0.8 && p.y <= h.maxY + 1.5 &&
            p.z >= h.minZ - 0.5 && p.z <= h.maxZ + 0.5
          ) {
            return s;
          }
        }
      } else if (p.distanceTo(s.center) < 6.5) {
        return s;
      }
    }
    return null;
  }

  update(dt) {
    const g = this.g,
      p = g.player,
      s = g.profile.data.settings,
      motion = !s.reduceMotion && s.cameraEffects;
    const isDefusal = getModeRules(g.match?.mode).defusal;
    const freeze = g.match?.phase === 'freeze';

    if (g.photoMode) {
      this.group.visible = false;
      this.flash.visible = false;
      this.knife.update(dt, false, 0, 1, false, false);
      return;
    }

    // Slot hotkeys & scroll wheel (disabled while planting or defusing C4)
    if (p.alive && !g.cheatMenuOpen && !g.ui?.buyMenuOpen && !this.isPlanting && !this.isDefusing) {
      if (g.input.tapKey('Digit1')) this.switchSlot(1);
      else if (g.input.tapKey('Digit2')) this.switchSlot(2);
      else if (g.input.tapKey('Digit3')) this.switchSlot(3);
      else if (g.input.tapKey('Digit4')) this.switchSlot(4);
      else if (g.input.tapKey('Digit5')) this.switchSlot(5);
      else if (g.input.tap('quickSwap')) {
        if (this.activeSlot === 3) {
          const fallback = this.lastCombatSlot !== 3 ? this.lastCombatSlot : (this.slots[1] ? 1 : 2);
          if (!this.switchSlot(fallback)) this.switchSlot(this.slots[1] ? 1 : 2);
        } else if (this.activeSlot !== 1 && this.slots[1] && this.lastCombatSlot === 1) {
          this.switchSlot(1);
        } else if (this.activeSlot === 1 && this.slots[2]) {
          this.switchSlot(2);
        } else if (this.activeSlot === 2 && this.slots[1]) {
          this.switchSlot(1);
        } else {
          this.switchSlot(this.melee ? (this.slots[1] ? 1 : 2) : 3);
        }
      } else if (g.input.wheel !== 0) {
        const avail = [1, 2, 3, 4, 5].filter((sl) => {
          if (sl === 1) return !!this.slots[1];
          if (sl === 2) return !!this.slots[2];
          if (sl === 3) return true;
          if (sl === 4) return this.grenades.length > 0;
          return !!p.hasC4;
        });
        const cur = avail.indexOf(this.activeSlot);
        if (avail.length > 1) {
          const nextIdx = (cur + g.input.wheel + avail.length) % avail.length;
          this.switchSlot(avail[nextIdx]);
        }
      }
      if (g.input.tap('drop')) this.dropCurrentWeapon();
    }

    // E key (use): Plant / Defuse / Pickup Weapon / Toggle Door
    this.isPlanting = false;
    this.isDefusing = false;
    if (p.alive && !freeze && isDefusal && !g.ui?.buyMenuOpen) {
      const c4 = g.utility?.c4Planted;
      const inSite = this._playerInBombsite();
      const useHeld = g.input.held('use') || g.input.heldKey('KeyE');
      const useTap = g.input.tap('use') || g.input.tapKey('KeyE');
      const canDefuse = p.team === 'ct' && c4 && !c4.exploded && p.pos.distanceTo(c4.pos) < 2.8 && (!c4.defuser || !c4.defuser.alive || c4.defuser === p);
      const canPlant =
        p.team === 't' &&
        p.hasC4 &&
        !c4 &&
        inSite &&
        p.grounded &&
        (this.activeSlot === 5 ? (g.input.held('fire') || useHeld) : useHeld);

      if (canDefuse && useHeld) {
        if (this.defuseProgress === 0) {
          g.audio.playSample?.(SC_UTILITY_CATALOG.c4.sounds.disarmStart, 0.75);
          c4.lastDefuseSoundAt = g.time;
        }
        c4.defuser = p;
        this.isDefusing = true;
        const req = p.hasDefuseKit ? 5.0 : 10.0;
        this.defuseProgress = Math.min(1, this.defuseProgress + dt / req);
        if (this.defuseProgress >= 1) {
          this.defuseProgress = 0;
          this.isDefusing = false;
          c4.defuser = null;
          g.match?.onC4Defused?.(p);
        }
      } else {
        if (c4 && c4.defuser === p) c4.defuser = null;
        this.defuseProgress = 0;
        if (canPlant) {
          if (this.activeSlot !== 5) this.switchSlot(5, true);
          if (this.plantProgress === 0) g.audio.playSample?.(SC_UTILITY_CATALOG.c4.sounds.initiate, 0.75);
          this.isPlanting = true;
          this.plantProgress = Math.min(1, this.plantProgress + dt / 3.2);
          if (this.plantProgress >= 1) {
            this.plantProgress = 0;
            this.isPlanting = false;
            p.hasC4 = false;
            g.match?.onC4Planted?.(p, p.pos, inSite);
            this.switchSlot(this.slots[1] ? 1 : 2, false);
          }
        } else {
          this.plantProgress = 0;
          if (useTap) {
            if (!this.pickupNearestWeapon()) {
              g.world?.toggleNearestDoor?.(p.pos);
            }
          }
        }
      }
    } else {
      this.plantProgress = 0;
      this.defuseProgress = 0;
    }

    if (p.alive && g.input.tap('inspect') && !this.reloadLeft && !p.ads) {
      this.inspectDuration = this.melee
        ? this.knife.getInspectDuration()
        : (this.gunAsset?.getDuration('inspect') || 4.0);
      this.inspectLeft = this.inspectDuration;
    }

    if (g.input.held('fire') || (this.activeSlot <= 2 && g.input.tap('scope'))) this.inspectLeft = 0;
    this.inspectLeft = Math.max(0, this.inspectLeft - dt);
    this.swapLeft = Math.max(0, this.swapLeft - dt);

    const inspecting =
      this.inspectLeft > 0 ? 1 - this.inspectLeft / Math.max(0.001, this.inspectDuration) : 0;
    const drawingKnife = this.swapLeft > 0 && this.melee;
    const knifeDrawPhase = drawingKnife ? 1 - this.swapLeft / Math.max(0.001, this.swapDuration) : 1;

    this.knife.update(
      dt,
      this.melee,
      inspecting,
      knifeDrawPhase,
      drawingKnife,
      this.inspectLeft > 0 && this.melee
    );

    this.cooldown = Math.max(0, this.cooldown - dt);
    this.sprayKick = Math.max(0, this.sprayKick - dt * 3.4);

    if (this.isDefusing || this.isPlanting) return;

    if (this.melee) {
      this.group.visible = false;
      this.flash.visible = false;
      this.wasScoped = false;
      return;
    }

    // Scope toggle on scoped rifles & snipers
    const hasScope = this.activeSlot <= 2 && (this.spec?.zoom || 0) > 0;
    if (p.alive && hasScope && !this.reloadLeft && !this.swapLeft && g.input.tap('scope')) {
      const maxStage = this.spec.zoom2 ? 2 : 1;
      this.zoomStage = (this.zoomStage + 1) % (maxStage + 1);
      p.ads = this.zoomStage > 0;
      const zUrl = p.ads ? this.gunCfg?.sounds?.zoomIn : this.gunCfg?.sounds?.zoomOut;
      if (zUrl) g.audio.playSample?.(zUrl, 0.55);
    } else if (!hasScope) {
      this.zoomStage = 0;
      p.ads = false;
    }
    p.adsFov = this.zoomStage === 2 && this.spec?.zoom2 ? this.spec.zoom2 : (this.spec?.zoom || 38);

    this.shotAge += dt;
    this.kick *= Math.exp(-dt * 15);

    const activeId = this.getActiveWeaponId();
    const isBoltAction = ['ssg08', 'awp'].includes(activeId);
    if (!this.boltBackPlayed && this.shotAge > (isBoltAction ? 0.26 : 0.08)) {
      this.boltBackPlayed = true;
      if (isBoltAction && this.gunCfg?.sounds?.boltBack) {
        g.audio.playSample?.(this.gunCfg.sounds.boltBack, 0.68);
      }
      this.group.updateWorldMatrix(true, false);
      this.boltAnchor.getWorldPosition(this.muzzle);
      g.effects.burst(this.muzzle, 0xe6c681, 1, 2, 0.65, 9);
    }
    if (!this.boltFwdPlayed && this.shotAge > (isBoltAction ? 0.54 : 0.20)) {
      this.boltFwdPlayed = true;
      if (isBoltAction && this.gunCfg?.sounds?.boltFwd) {
        g.audio.playSample?.(this.gunCfg.sounds.boltFwd, 0.68);
      }
    }

    let reloadPhase = 0;
    if (this.reloadLeft) {
      this.reloadLeft = Math.max(0, this.reloadLeft - dt);
      reloadPhase = 1 - this.reloadLeft / Math.max(0.001, this.reloadDuration);
      const stage = Math.floor(reloadPhase * 3);
      if (stage !== this.reloadStage) {
        this.reloadStage = stage;
        if (stage === 1 && this.gunCfg?.sounds?.clipIn) {
          g.audio.playSample?.(this.gunCfg.sounds.clipIn, 0.72);
        } else if (stage === 2 && this.gunCfg?.sounds?.boltBack) {
          g.audio.playSample?.(this.gunCfg.sounds.boltBack, 0.65);
        }
      }
      if (!this.reloadLeft) {
        const count = Math.min(this.spec.mag - this.ammo, this.reserve);
        this.ammo += count;
        if (!getModeRules(g.match?.mode).infiniteReserve) this.reserve -= count;
        this._persistActiveAmmo();
        if (this.gunCfg?.sounds?.boltFwd) {
          g.audio.playSample?.(this.gunCfg.sounds.boltFwd, 0.7);
        } else {
          g.audio.play('bolt');
        }
      }
    }

    const scopedNow = !!(p.ads && !this.reloadLeft && p.alive);
    const blend = 1 - Math.exp(-dt * 18);
    this.adsBlend += ((scopedNow ? 1 : 0) - this.adsBlend) * blend;
    this.group.visible = p.alive && this.adsBlend < 0.65;

    if (this.group.visible) {
      this._syncViewmodelProjection();
      syncViewmodelWorldLighting(g, this.gunAsset, this._lightState, dt);

      const drawingGun = this.swapLeft > 0;
      if (this.gunAsset?.ready) {
        if (this.activeSlot === 5 && this.isPlanting) {
          this.gunAsset.updateAction('shoot', this.plantProgress, dt, s.reduceMotion);
        } else if (this.activeSlot === 4 && this._throwAnimLeft > 0) {
          const tPhase = Math.min(1, 1 - this._throwAnimLeft / 0.28);
          this.gunAsset.updateAction('shoot', tPhase, dt, s.reduceMotion);
        } else if (this.activeSlot === 4 && this._pinPulled) {
          this._pinPullAge = Math.min(1, (this._pinPullAge || 0) + dt * 2.4);
          this.gunAsset.updateAction('reload', 0.2 + this._pinPullAge * 0.75, dt, s.reduceMotion);
        } else if (this.reloadLeft > 0) {
          this.gunAsset.updateAction('reload', reloadPhase, dt, s.reduceMotion);
        } else if (drawingGun) {
          const dPhase = 1 - this.swapLeft / Math.max(0.001, this.swapDuration);
          this.gunAsset.updateAction('draw', dPhase, dt, s.reduceMotion);
        } else if (this.shotAge < this.shootClipDuration) {
          this.gunAsset.updateAction('shoot', this.shotAge / this.shootClipDuration, dt, s.reduceMotion);
        } else if (this.inspectLeft > 0) {
          this.gunAsset.updateAction('inspect', inspecting, dt, s.reduceMotion);
        } else {
          this.gunAsset.updateAction('idle', 0, dt, s.reduceMotion);
        }
      }

      const speed = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 6.5);
      const bob = motion && p.grounded ? Math.sin(g.time * 10.5) * speed * 0.007 : 0;
      this.sway.x += (Math.max(-0.025, Math.min(0.025, -g.input.dx * 0.0005)) - this.sway.x) * blend;
      this.sway.y += (Math.max(-0.020, Math.min(0.020, g.input.dy * 0.0005)) - this.sway.y) * blend;

      this.group.position.set(
        (motion ? this.sway.x : 0) - this.adsBlend * 0.12,
        bob + (motion ? -this.sway.y * 0.5 : 0) - this.kick * 0.011,
        this.kick * 0.032 - this.adsBlend * 0.08
      );
      this.group.rotation.set(
        motion ? this.kick * 0.032 + bob * 0.5 : 0,
        0,
        motion ? this.sway.x * 0.6 : 0
      );
    }

    this.flash.visible =
      this.activeSlot <= 2 &&
      !this.spec?.silenced &&
      this.group.visible &&
      p.alive &&
      s.effects &&
      !s.reduceFlashes &&
      this.shotAge < 0.04;
    this.flash.rotation.y = this.shotAge * 100;

    if (!p.alive || freeze || g.ui?.buyMenuOpen) return;

    // Slot 4: Grenade throw logic
    if (this.activeSlot === 4) {
      if (this._throwAnimLeft > 0) {
        this._throwAnimLeft = Math.max(0, this._throwAnimLeft - dt);
        if (this._throwAnimLeft === 0 && this._pendingThrowSwap) {
          const next = this._pendingThrowSwap;
          this._pendingThrowSwap = null;
          this.switchSlot(next.slot, next.isSwap);
        }
        return;
      }
      const gr = this.getActiveGrenade();
      if (gr && !this.swapLeft) {
        const holdPrimary = g.input.held('fire');
        const holdSecondary = g.input.held('scope');
        if ((holdPrimary || holdSecondary) && !this._pinPulled) {
          this._pinPulled = true;
          this._pinPullAge = 0;
          this._throwPower = holdSecondary ? 9.5 : 19.5;
          const pSnd = SC_UTILITY_CATALOG[gr.id]?.sounds?.pin;
          if (pSnd) g.audio.playSample?.(pSnd, 0.5);
        } else if (this._pinPulled && !holdPrimary && !holdSecondary) {
          this._pinPulled = false;
          this._pinPullAge = 0;
          this.shotAge = 0;
          const throwId = gr.id;
          if (consumeGrenade(this.grenades, throwId)) {
            const origin = g.camera.position.clone();
            const dir = g.camera.getWorldDirection(new T.Vector3());
            origin.addScaledVector(dir, 0.45);
            g.utility?.throwGrenade(p, throwId, origin, dir, this._throwPower || 19.5);
            this._throwAnimLeft = 0.28;
            if (!this.grenades.length) {
              this._pendingThrowSwap = { slot: this.slots[1] ? 1 : 2, isSwap: false };
            } else {
              this.activeGrenadeIdx = this.activeGrenadeIdx % this.grenades.length;
              this._pendingThrowSwap = { slot: 4, isSwap: true };
            }
          }
        }
      }
      return;
    }

    if (this.activeSlot === 5) return; // C4 handles plant above

    if (g.input.tap('reload') && !g.world?.stageZones?.length) this.reload();
    const wantsFire = this.spec.auto ? g.input.held('fire') : g.input.tap('fire');
    if (wantsFire) this.fire();
    if (!this.ammo && this.reserve > 0 && s.autoReload && !this.reloadLeft) this.reload();
  }

  fire() {
    const g = this.g,
      p = g.player;
    if (!p.alive || this.isDefusing || this.isPlanting || this.activeSlot > 2 || this.swapLeft || this.cooldown || this.reloadLeft || !this.ammo) return;
    if (g.match?.phase === 'freeze') return;
    this.inspectLeft = 0;
    this.ammo--;
    this._persistActiveAmmo();
    this.cooldown = this.spec.interval;
    g.match.stats.shots++;

    const activeId = this.getActiveWeaponId();
    const firePool = this.gunCfg?.sounds?.fire;
    if (firePool?.length) {
      const url = firePool[Math.floor(Math.random() * firePool.length)];
      g.audio.playSample?.(url, this.spec.silenced ? 0.56 : 0.82);
      g.replay?.captureAudio?.('shot', 1, 0, activeId);
    } else {
      g.audio.play('shot', 1, 0, activeId);
    }

    this.kick = 1;
    this.shotAge = 0;
    this.shootClipDuration = Math.min(
      this.gunAsset?.getDuration('shoot') || 0.8,
      Math.max(0.18, this.spec.interval * 0.96)
    );
    this.boltBackPlayed = false;
    this.boltFwdPlayed = false;
    p.spawnProtection = 0;

    const hSpeed = Math.hypot(p.vel.x, p.vel.z);
    const moveSpread = hSpeed > 1.2 ? Math.min(0.048, hSpeed * 0.0055) : 0;
    const airSpread = p.grounded ? 0 : 0.085;
    const crouchMul = p.crouching ? 0.65 : 1;
    const scopedMul = p.ads ? (this.spec.category === 'sniper' ? 0.08 : 0.45) : 1;
    const totalSpread =
      (this.spec.spread * crouchMul * scopedMul) +
      moveSpread * (this.spec.category === 'smg' ? 0.45 : 1) +
      airSpread +
      this.sprayKick * 0.045;

    const pellets = this.spec.pellets || 1;
    const fwd = new T.Vector3();
    g.camera.getWorldDirection(fwd);

    let anyHit = false;
    for (let pi = 0; pi < pellets; pi++) {
      this.dir.copy(fwd);
      if (totalSpread > 0.0005) {
        this.dir.x += (g.random() - 0.5) * totalSpread;
        this.dir.y += (g.random() - 0.5) * totalSpread + this.sprayKick * 0.035;
        this.dir.z += (g.random() - 0.5) * totalSpread;
        this.dir.normalize();
      }
      this.ray.set(g.camera.position, this.dir);
      this.ray.far = g.profile.data.settings.drawDistance;
      this.hits.length = 0;
      g.scene.updateMatrixWorld(true);
      this.ray.intersectObjects(g.hitMeshes, false, this.hits);
      const wall = g.world.cast(g.camera.position, this.dir, this.ray.far);
      const end = wall
        ? wall.point.clone()
        : g.camera.position.clone().addScaledVector(this.dir, this.ray.far);

      const hit = this.hits.find(
        (h) =>
          h.object.userData.actor.alive &&
          h.object.userData.actor.group.visible &&
          h.object.visible &&
          !g.isAlly?.(p, h.object.userData.actor)
      );

      if (hit && (!wall || hit.distance < wall.distance)) {
        end.copy(hit.point);
        const target = hit.object.userData.actor;
        const zone = hit.object.userData.zone;
        const hbMult = zone === 'head' ? (this.spec.headshotMult || 2.0) : (HITBOX[zone] || 1);
        const rawDmg = this.spec.damage * hbMult * (g.match.upgrades?.damage || 1);
        if (!anyHit) {
          anyHit = true;
          g.match.stats.hits++;
          g.match.stats.streak++;
          g.match.stats.reactionSum += g.time - target.exposedAt;
          g.match.stats.reactionCount++;
          g.hitAt = g.time;
          g.headHit = zone === 'head';
          g.audio.play(zone === 'head' ? 'head' : 'hit');
          if (zone === 'head') g.match.stats.headshots++;
          g.lastDamageNumber = Math.round(rawDmg);
          g.lastHitPosition = hit.point.clone();
        }
        g.effects.burst(hit.point, zone === 'head' ? 0xffdf9d : 0x8cf4e3, zone === 'head' ? 14 : 6, 4, 0.35);
        g.damage(target, rawDmg, p, zone, hit.distance, activeId);
        if (target.training) target.respawnAt = g.time + 0.6;
      } else if (pi === 0) {
        g.match.stats.streak = 0;
        g.effects.impact(wall, 0xffcc8a);
      }

      if (pi === 0 && !this.spec.silenced) {
        this.group.updateWorldMatrix(true, false);
        this.flash.getWorldPosition(this.muzzle);
        g.effect(p.ads ? g.camera.position : this.muzzle, end, 0xffd580);
      }
    }

    g.flashAt = g.time;
    this.sprayKick = Math.min(1.4, this.sprayKick + (this.spec.recoil || 0.02) * 4.5);

    if (g.profile.data.settings.cameraEffects && !g.profile.data.settings.reduceMotion) {
      p.recoil += (this.spec.recoil || 0.02) * g.profile.data.settings.shake;
    }
    if (this.spec.category === 'sniper' && !this.spec.auto && p.ads) {
      this.zoomStage = 0;
      p.ads = false;
    }
    g.action('fire');
    if (p.ads) g.action('scope');
  }

  dispose() {
    this._clearVmCache();
    this.knife?.dispose?.();
  }
}
