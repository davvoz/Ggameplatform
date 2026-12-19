/**
 * Small drawings thrown around by the effects, one list of frames each.
 * r red  n orange  y gold  o white  + # - light, main and dark tone of a species
 */
export const BITS = {
    flame: [
        ['...r...', '..rr...', '..rrr.r', '.rrnrr.', '.rnynr.', '.rnyyr.', '..yoy..'],
        ['..r..', '.rr..', '.rnr.', '.nyn.', '..y..'],
        ['.r.', 'rnr', '.r.'],
    ],
    shard: [
        ['..o..', '.o+#.', '.o+#.', 'o++##', '.++#.', '.+#-.', '..-..'],
        ['.o.', 'o+#', '+##', '.-.'],
    ],
    drop: [
        ['..#..', '..#..', '.###.', '#o###', '#+##-', '.#--.'],
        ['.#.', '#o#', '-#-'],
    ],
    coin: [
        ['.yyy.', 'yoyyn', 'yoynn', 'yoynn', 'yyyyn', '.nnn.'],
        ['.yy.', 'yoyn', 'yoyn', 'yoyn', 'yoyn', '.nn.'],
        ['yn', 'yn', 'yn', 'yn', 'yn', 'yn'],
        ['.yy.', 'yoyn', 'yoyn', 'yoyn', 'yoyn', '.nn.'],
    ],
    spark: [
        ['...o...', '...+...', '..+#+..', 'o+#o#+o', '..+#+..', '...+...', '...o...'],
        ['..o..', '..+..', 'o+#+o', '..+..', '..o..'],
        ['.+.', '+o+', '.+.'],
    ],
    star: [
        ['...y...', '..yyy..', 'yyyoyyy', '.yyyyy.', '.yy.yy.', '.n...n.'],
        ['..y..', 'yyoyy', '.yyy.', '.n.n.'],
    ],
    cross: [
        ['rr...rr', 'rrr.rrr', '.rrrrr.', '..rrr..', '.rrrrr.', 'rrr.rrr', 'rr...rr'],
    ],
};
