import { Ev } from '../Events.js';
import { Boss } from './Boss.js';

/** how far back the engine lurches when it slams the brakes */
const LURCH = 110;

/**
 * SUPREMO EXPRESS: the engine of the party train, decked out for the
 * birthday, its crew still aboard. It stands at the head of the train with its
 * cab towards Nonna and fights from there. Its y is the roof line: the body
 * above it is the target, the wheels below it are scenery.
 *
 *  coal   the chimney throws burning coal high; shadows show where it lands
 *  steam  the cylinders blast steam along the roof: jump
 *  cab    a machinegun in the cab window, at chest height: crouch
 *  crew   the firemen jump down from the cab
 *  brake  (full steam) the brakes scream and the engine lurches back at her: get away
 */
export class Locomotive extends Boss {
    phases = [0.5];
    attacks = [['coal', 'steam', 'cab', 'crew'], ['coal', 'brake', 'steam', 'cab', 'coal', 'brake', 'crew']];
    parTicks = 70 * 60;
    facing = 1;
    home = 0;
    shotsLeft = 0;

    intro(world) {
        this.home = this.x;
        this.anim = this.t % 40 < 20 ? 'whistle' : 'idle';
        if (this.t === 1) this.say(world, 'NEXT STOP: NOWHERE!', 100);
        return this.t > 100;
    }

    restTick() {
        this.vx = 0;
        this.anim = 'idle';
    }

    /** Where the cab ends, towards Nonna. */
    get face() {
        return this.x - this.w / 2;
    }

    coal(world) {
        this.vx = 0;
        this.anim = this.t > 30 && this.t < 50 ? 'chimney' : 'idle';
        const lumps = 3 + this.phase;
        if (this.t === 30) {
            const px = world.player.body.x;
            for (let i = 0; i < lumps; i++) {
                const tx = Math.max(this.arenaLeft + 12, Math.min(this.face - 16, px + (i - (lumps - 1) / 2) * 38));
                const flight = 76 + i * 8;
                this.lob(world, 'eShell', this.x + 34, this.y - 62, tx, flight, 0.15);
                world.events.emit(Ev.TELEGRAPH, tx, world.terrain.groundY(tx), flight, 0, 'shadow');
            }
        }
        return this.t > 90;
    }

    steam(world) {
        this.vx = 0;
        this.anim = this.t < 30 ? 'idle' : 'steam';
        if (this.t === 1) world.events.emit(Ev.TELEGRAPH, this.x, this.y, 0, 0, 'jump');
        const puffs = this.phase > 0 ? [30, 66] : [30];
        if (puffs.includes(this.t)) {
            const y = world.terrain.groundY(this.face);
            this.shoot(world, 'wave', this.face - 8, y - 6, -2.6, 0);
            world.events.emit(Ev.SHOCKWAVE, this.face, y);
        }
        return this.t > puffs.at(-1) + 40;
    }

    cab(world) {
        this.vx = 0;
        if (this.t === 1) {
            this.shotsLeft = this.phase > 0 ? 18 : 12;
            world.events.emit(Ev.TELEGRAPH, this.face - 4, this.y - 19, 0, 0, 'glow');
            world.events.emit(Ev.TELEGRAPH, this.x, this.y, 0, 0, 'duck');
        }
        this.anim = this.t < 40 ? 'gunOut' : 'gunFire';
        if (this.t >= 40 && (this.t - 40) % 5 === 0 && this.shotsLeft > 0) {
            this.shotsLeft--;
            this.shoot(world, 'eBullet', this.face - 6, this.y - 19, -3, 0);
        }
        return this.shotsLeft === 0 && this.t > 40 + 5 * 12 + 20;
    }

    crew(world) {
        this.vx = 0;
        this.anim = this.t < 50 ? 'door' : 'idle';
        if (this.t === 1) this.say(world, 'STOKERS, OUT!', 50);
        if ((this.t === 24 || (this.t === 44 && this.phase > 0)) && world.countAlive('grunt') < 3) {
            world.spawnEnemy('grunt', this.face - 10, this.y - 30, { awake: true, state: 'enter' });
        }
        return this.t > 70;
    }

    brake(world) {
        if (this.t === 1) {
            this.say(world, 'BRAKES!', 40);
            world.events.emit(Ev.SHAKE, 0, 0, 3, 40);
        }
        if (this.t < 40) {
            this.vx = 0;
            this.anim = 'brake';
            return false;
        }
        if (this.t < 120 && this.x > this.home - LURCH) {
            this.anim = 'brake';
            this.vx = -3;
            if (this.x + this.vx <= this.home - LURCH) {
                this.vx = 0;
                world.events.emit(Ev.SHAKE, 0, 0, 5, 12);
                this.t = 120;
            }
            return false;
        }
        this.anim = 'idle';
        this.vx = 0;
        return this.t > 140 && this.walkTo(this.home, 1);
    }

    onPhase(world) {
        this.say(world, 'FULL STEAM AHEAD!', 70);
        world.events.emit(Ev.EXPLODE, this.x + 20, this.y - 50, 30, 0, 'fire');
    }

    move(world) {
        this.x += this.vx;
        this.y = world.terrain.groundY(this.x);
    }

    onDeath(world) {
        world.events.emit(Ev.SPEECH, this.x, this.y - 70, 0, 0, 'END OF THE LINE...', this);
    }
}
