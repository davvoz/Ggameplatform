/**
 * The walkable surfaces of a scene: one or more layers, each an array with
 * the surface height at every x (null where a platform has a gap). The data
 * comes from the heightmap editor in `tools/`.
 */
const SNAP = 8;
const MIN_LEDGE = 140;
/**
 * A layer painted to within this many pixels of an edge reaches the edge, and goes on at
 * that height off the screen: the editor's brush stops a pixel or two short, and that gap
 * at the side of the floor was a pit monsters fell into and stayed in.
 */
const EDGE_REACH = 16;

/** The same surfaces seen in a mirror, for flipped scenes. */
export function mirrorLayers(layers) {
    return layers.map((layer) => [...layer].reverse());
}

/** The layer with the pixels between its painted ends and the screen's edges filled, when they are few. */
function toTheEdges(layer) {
    const filled = [...layer];
    const first = filled.findIndex((y) => y != null);
    if (first > 0 && first < EDGE_REACH) filled.fill(filled[first], 0, first);
    const last = filled.findLastIndex((y) => y != null);
    const short = filled.length - 1 - last;
    if (last >= 0 && short > 0 && short < EDGE_REACH) filled.fill(filled[last], last + 1);
    return filled;
}

function segmentsOf(layer, index) {
    const segments = [];
    let start = null;
    for (let x = 0; x <= layer.length; x++) {
        const solid = x < layer.length && layer[x] != null;
        if (solid && start === null) start = x;
        if (!solid && start !== null) {
            segments.push({ layer: index, minX: start, maxX: x - 1 });
            start = null;
        }
    }
    return segments;
}

export class Terrain {
    #layers;
    #width;
    #ledges;

    /** @param {{width: number, height: number, layers: (number|null)[][]}} data */
    constructor({ width, height, layers }) {
        this.#width = width;
        this.height = height;
        this.#layers = layers.filter((layer) => layer.some((y) => y != null)).map(toTheEdges);
        this.#ledges = this.#layers
            .flatMap((layer, i) => segmentsOf(layer, i))
            .filter((s) => s.maxX - s.minX >= MIN_LEDGE)
            .map((s) => ({ ...s, y: this.#surfaceOf(s.layer, (s.minX + s.maxX) / 2) }));
    }

    get width() {
        return this.#width;
    }

    /** Every ledge a monster can stand on, long enough to walk. */
    get ledges() {
        return this.#ledges;
    }

    /** Off the screen: the layer's height at that edge, if it reaches it (`toTheEdges`). */
    #edgeOf(layer, fromLeft) {
        return layer[fromLeft ? 0 : this.#width - 1] ?? null;
    }

    #surfaceOf(layerIndex, x) {
        const layer = this.#layers[layerIndex];
        if (x < 0 || x > this.#width - 1) return this.#edgeOf(layer, x < 0);
        const clamped = x;
        const i = Math.floor(clamped);
        const y0 = layer[i];
        if (y0 == null) return null;
        const y1 = layer[Math.min(i + 1, this.#width - 1)];
        return y1 == null ? y0 : y0 + (y1 - y0) * (clamped - i);
    }

    /** All surface heights at x, topmost first. */
    surfacesAt(x) {
        const found = [];
        for (let i = 0; i < this.#layers.length; i++) {
            const y = this.#surfaceOf(i, x);
            if (y != null) found.push(y);
        }
        return found.sort((a, b) => a - b);
    }

    /** The lowest surface at x: the ground floor. */
    floorAt(x) {
        const found = this.surfacesAt(x);
        return found.length > 0 ? found.at(-1) : this.height;
    }

    /** The first surface at or under feet at `feetY` (a little above counts). */
    surfaceBelow(x, feetY) {
        for (const y of this.surfacesAt(x)) {
            if (y >= feetY - SNAP) return y;
        }
        return null;
    }

    /** The surface height at x on one layer, or null over a gap. */
    surfaceOn(layerIndex, x) {
        return this.#surfaceOf(layerIndex, x);
    }

    /**
     * Where a falling body crossing from `fromY` to `toY` at x lands, if it does.
     * @returns {{layer: number, y: number}|null}
     */
    landing(x, fromY, toY) {
        let best = null;
        for (let i = 0; i < this.#layers.length; i++) {
            const y = this.#surfaceOf(i, x);
            const crossed = y != null && y >= fromY - SNAP && y <= toY;
            if (crossed && (best === null || y < best.y)) best = { layer: i, y };
        }
        return best;
    }

    /** The layer index of the floor at x (the lowest surface). */
    floorLayerAt(x) {
        let best = null;
        for (let i = 0; i < this.#layers.length; i++) {
            const y = this.#surfaceOf(i, x);
            if (y != null && (best === null || y > best.y)) best = { layer: i, y };
        }
        return best?.layer ?? 0;
    }

    /**
     * Can a walker drop off this end of the ledge? Not off an end that runs
     * off the screen: out there the ledge goes on, with nothing to drop from.
     */
    dropsOff(ledge, left) {
        return left ? ledge.minX >= EDGE_REACH : ledge.maxX <= this.#width - 1 - EDGE_REACH;
    }

    /** The ledge of a layer around x (a pixel past its ends still counts). */
    ledgeOf(layerIndex, x) {
        return this.#ledges.find((l) => l.layer === layerIndex && x >= l.minX - 2 && x <= l.maxX + 2) ?? null;
    }
}
