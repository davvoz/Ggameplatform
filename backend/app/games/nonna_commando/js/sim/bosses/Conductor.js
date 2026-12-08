import { Ev } from '../Events.js';
import { Boss } from './Boss.js';

/**
 * IL CONTROLLORE, the ticket inspector of the Supremo's train: a wall of
 * purple uniform with a ticket punch the size of a waffle iron.
 *
 *  tickets  punched tickets flung flat across the roof at chest height: crouch
 *  skim     (angry) tickets flung low along the roof: jump
 *  stamp    a leap, and a landing that sends shockwaves along the roof: jump
 *  whistle  a blast on the whistle calls two soldiers down onto the roof
 */
export class Conductor extends Boss {
    phases = [0.5];
    attacks = [['tickets', 'stamp', 'whistle'], ['tickets', 'skim', 'stamp', 'whistle', 'skim']];
    parTicks = 45 * 60;
    home = 0;
    jumped = false;
    landedAt = 0;
    shotsLeft = 0;

    intro(world) {
        this.home = this.arenaRight - 70;
        this.facing = -1;
        this.anim = 'walk';
        if (this.t === 1) this.say(world, 'TICKETS, PLEASE!', 90);
        return this.walkTo(this.home, 0.9) && this.t > 90;
    }

    restTick(world) {
        this.vx = 0;
        this.anim = 'idle';
        this.facePlayer(world);
    }

    tickets(world) {
        return this.#fling(world, 'duck', 19, 3 + this.phase);
    }

    skim(world) {
        return this.#fling(world, 'jump', 6, 4);
    }

    /** A volley of tickets at one height, after the warning for it. */
    #fling(world, warning, height, count) {
        this.vx = 0;
        this.facePlayer(world);
        if (this.t === 1) {
            this.shotsLeft = count;
            world.events.emit(Ev.TELEGRAPH, this.x, this.y, 0, 0, warning);
        }
        this.anim = (this.t - 30) % 22 < 8 ? 'throw' : 'punch';
        if (this.t >= 30 && (this.t - 30) % 22 === 0 && this.shotsLeft > 0) {
            this.shotsLeft--;
            this.shoot(world, 'eBullet', this.x + this.facing * 14, this.y - height, this.facing * 2.8, 0);
        }
        return this.shotsLeft === 0 && this.t > 30 + 22 * count + 10;
    }

    stamp(world) {
        if (this.t === 1) this.jumped = false;
        if (this.t < 22) {
            this.anim = 'crouch';
            this.vx = 0;
            this.facePlayer(world);
            return false;
        }
        if (!this.jumped) {
            this.jumped = true;
            this.vy = -5.4;
            this.onGround = false;
            const target = Math.max(this.arenaLeft + 30, Math.min(this.arenaRight - 30, world.player.body.x));
            this.vx = (target - this.x) / 44;
            this.anim = 'jump';
            this.say(world, 'NO TICKET?', 30);
            return false;
        }
        if (this.onGround) {
            if (this.anim === 'jump') {
                this.anim = 'land';
                this.vx = 0;
                this.landedAt = this.t;
                this.shockwave(world, this.x, 2.4 + this.phase * 0.3);
            }
            return this.t - this.landedAt > 30 || this.t > 200;
        }
        return false;
    }

    whistle(world) {
        this.vx = 0;
        this.anim = 'whistle';
        if (this.t === 1) this.say(world, 'FWEEEET!', 40);
        if (this.t === 30 && world.countAlive('grunt') < 3) {
            const px = world.player.body.x;
            for (const dx of [-70, 70]) {
                const x = Math.max(this.arenaLeft + 20, Math.min(this.arenaRight - 20, px + dx));
                world.spawnEnemy('grunt', x, -20, { awake: true, state: 'enter' });
            }
        }
        return this.t > 60;
    }

    onPhase(world) {
        this.say(world, 'FINE: 500 EURO!', 70);
    }

    move(world) {
        if (this.onGround && this.vy >= 0) {
            this.x += this.vx;
            this.y = world.terrain.groundY(this.x);
            return;
        }
        this.vy += 0.24;
        this.x += this.vx;
        this.y += this.vy;
        const gy = world.terrain.groundY(this.x);
        if (this.y >= gy) {
            this.y = gy;
            this.vy = 0;
            this.onGround = true;
        }
    }

    onDeath(world) {
        world.events.emit(Ev.SPEECH, this.x, this.y - 50, 0, 0, 'I GET OFF HERE', this);
    }
}
