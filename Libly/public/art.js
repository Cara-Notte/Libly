/* Drawings: a jacket motif per genre, objects that sit on shelves, floor tiles. */

/** A small random generator, so one book always gets the same drawing. */
function seededRandom(seed) {
    let state = (Number(seed) * 2654435761) >>> 0 || 1;
    return (min = 0, max = 1) => {
        state = (Math.imul(state ^ (state >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
        return min + ((state ^ (state >>> 13)) >>> 0) / 4294967296 * (max - min);
    };
}

const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const n = value => Math.round(value * 10) / 10;

// Each motif fills a 200 by 300 jacket and leaves the top third for the title.
// `a` and `b` are the genre's two accent colours, `ink` is its title colour.
const JACKET_ART = {
    fingerprint({ a, b }, r) {
        const x = r(70, 130);
        return `<g fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round">
            ${repeat(7, i => `<ellipse cx="${n(x)}" cy="215" rx="${8 + i * 13}" ry="${14 + i * 15}"
                stroke-dasharray="${n(r(50, 130))} ${n(r(12, 24))}" transform="rotate(${n(r(-14, 14))} ${n(x)} 215)"/>`)}
            </g><circle cx="${n(x)}" cy="215" r="5" fill="${b}"/>`;
    },
    keyhole({ a, b, ink }, r) {
        const x = r(75, 125);
        return `<path d="M${n(x)} 170L-20 320H220z" fill="${a}"/>
            <circle cx="${n(x)}" cy="180" r="48" fill="${b}"/>
            <circle cx="${n(x)}" cy="180" r="20" fill="#1d0f33"/><path d="M${n(x - 9)} 185h18l12 60h-42z" fill="#1d0f33"/>
            <circle cx="${n(x + 5)}" cy="176" r="5" fill="${ink}"/>`;
    },
    city({ a, b, ink }, r) {
        return `<circle cx="${n(r(40, 160))}" cy="150" r="28" fill="${b}"/>${repeat(6, i => {
            const height = r(70, 165);
            const x = i * 34 - 2;
            return `<path d="M${x} 300v${n(-height)}h30v${n(height)}z" fill="${i % 2 ? '#2c3c74' : '#0c1228'}"/>
                ${repeat(Math.floor(height / 20), j => r() > 0.45 ? `<path d="M${x + (r() > 0.5 ? 6 : 17)} ${n(300 - height + 10 + j * 20)}h7v9h-7z" fill="${r() > 0.8 ? b : a}"/>` : '')}`;
        })}<path d="M0 292h200v8H0z" fill="${ink}"/>`;
    },
    teeth({ a, b, ink }, r) {
        const eyes = r(55, 75);
        return `<path d="M0 205h200v95H0z" fill="${b}"/>
            ${repeat(6, i => `<path d="M${i * 34 - 2} 204h34l-17 ${n(r(36, 58))}z" fill="${ink}"/>`)}
            ${repeat(7, i => `<path d="M${i * 34 - 19} 300h34l-17 ${n(-r(24, 42))}z" fill="${ink}"/>`)}
            ${[-1, 1].map(side => `<path d="M${n(100 + side * (eyes + 12))} 128L${n(100 + side * 18)} 160q${side * 26} 22 ${n(side * (eyes - 6))} -32z" fill="${a}"/>
                <circle cx="${100 + side * 48}" cy="154" r="6" fill="${b}"/>`).join('')}`;
    },
    eye({ a, b, ink }, r) {
        const turn = r(0, 15);
        return `<g transform="translate(100 210)">
            <g transform="rotate(${n(turn)})" fill="${b}">${repeat(12, i => `<path d="M-8 0L0 -128L8 0z" transform="rotate(${i * 30})"/>`)}</g>
            <path d="M-88 0Q0 -88 88 0Q0 88 -88 0z" fill="${ink}"/><circle r="38" fill="${a}"/><circle r="19" fill="#20262d"/>
            <circle cx="8" cy="-8" r="6" fill="${ink}"/></g>`;
    },
    planet({ a, b, ink }, r) {
        const x = r(80, 125);
        const tilt = r(-28, -10);
        return `${repeat(16, () => `<circle cx="${n(r(0, 200))}" cy="${n(r(100, 300))}" r="${n(r(1, 3.4))}" fill="${ink}"/>`)}
            <g transform="rotate(${n(tilt)} ${n(x)} 210)">
            <ellipse cx="${n(x)}" cy="210" rx="104" ry="25" fill="none" stroke="${b}" stroke-width="9"/>
            <circle cx="${n(x)}" cy="210" r="58" fill="${a}"/>
            <path d="M${n(x - 55)} 192q55 18 110 0M${n(x - 57)} 172" stroke="${ink}" stroke-width="7" fill="none"/>
            <path d="M${n(x - 104)} 210a104 25 0 0 0 208 0" fill="none" stroke="${b}" stroke-width="9"/></g>
            <circle cx="${n(r(20, 45))}" cy="${n(r(125, 145))}" r="12" fill="${b}"/>`;
    },
    mountains({ a, b, ink }, r) {
        const ridge = (y, wobble, fill) => `<path d="M-5 300V${n(y + r(0, wobble))}${repeat(5, i =>
            `L${n(i * 42 + 18)} ${n(y - r(8, wobble))}L${n(i * 42 + 40)} ${n(y + r(4, wobble))}`)}V300z" fill="${fill}"/>`;
        const x = r(45, 150);
        return `<circle cx="${n(r(45, 155))}" cy="152" r="34" fill="${a}"/>
            ${ridge(205, 38, '#3f8f73')}
            <path d="M${n(x)} 262v-66l9-20 9 20v14h14v-22l7-15 7 15v74z" fill="${ink}"/>
            <path d="M${n(x + 6)} 212h6v10h-6z" fill="#123c30"/>
            ${ridge(246, 26, b)}${ridge(278, 18, '#123c30')}`;
    },
    flowers({ a, b, ink }, r) {
        const flower = (x, y, size, fill, heart) => `<path d="M${n(x)} ${n(y)}Q${n(x + r(-22, 22))} ${n(y + 60)} ${n(x + r(-8, 8))} 310" stroke="#2f7d5b" stroke-width="6" fill="none"/>
            <g transform="translate(${n(x)} ${n(y)}) rotate(${n(r(0, 60))})">
            ${repeat(6, i => `<ellipse cy="${-size}" rx="${n(size * 0.6)}" ry="${size}" fill="${fill}" transform="rotate(${i * 60})"/>`)}
            <circle r="${n(size * 0.52)}" fill="${heart}"/></g>`;
        return flower(r(135, 155), r(165, 180), 23, ink, b) + flower(r(45, 65), r(195, 215), 27, a, ink)
            + flower(r(110, 130), r(248, 262), 20, b, a);
    },
    burst({ a, b, ink }, r) {
        const points = 11 + Math.floor(r(0, 5));
        const star = (outer, inner, fill) => `<path fill="${fill}" d="M${repeat(points * 2, i => {
            const angle = Math.PI * i / points;
            const radius = i % 2 ? inner : outer;
            return `${n(100 + radius * Math.sin(angle))} ${n(212 - radius * Math.cos(angle))} `;
        })}z"/>`;
        return `${star(102, 66, a)}${star(72, 46, b)}<circle cx="100" cy="212" r="34" fill="${ink}"/>
            <circle cx="89" cy="206" r="4.5" fill="${a}"/><circle cx="111" cy="206" r="4.5" fill="${a}"/>
            <path d="M86 217q14 ${n(r(8, 17))} 28 0" stroke="${a}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    },
    arches({ a, b, ink }, r) {
        return `<circle cx="${n(r(50, 150))}" cy="150" r="32" fill="${b}"/>
            ${[[178, 34, a], [240, 28, ink]].map(([y, width, fill], row) => `
                <path d="M0 ${y}h200v122H0z" fill="${fill}"/>
                ${repeat(4, i => `<path d="M${i * 50 + 25 - width / 2} 300v${row ? -26 : -82}a${width / 2} ${width / 2} 0 0 1 ${width} 0v${row ? 26 : 82}z" fill="${row ? a : '#a96c0f'}"/>`)}`).join('')}`;
    },
    waves({ a, b, ink }, r) {
        const wave = (y, fill, shift) => `<path d="M${-50 + shift} ${y}${repeat(6, () => 'q12.5 -17 25 0t25 0')}V310H-60z" fill="${fill}"/>`;
        const x = r(60, 130);
        return `<circle cx="${n(r(45, 155))}" cy="158" r="38" fill="${b}"/>
            ${wave(212, a, 5)}<path d="M${n(x - 26)} 224h58l-12 20h-34zM${n(x)} 218v-40l28 36z" fill="${ink}"/>
            ${wave(236, '#a52a47', -12)}${wave(260, b, 8)}${wave(282, '#56091f', -4)}`;
    },
    portrait({ a, b, ink }) {
        return [[-58, a], [58, b], [0, ink]].map(([x, fill], i) => `<g transform="translate(${100 + x} ${i === 2 ? 14 : 0})">
            <circle cy="188" r="34" fill="${fill}"/><path d="M-62 300q0 -68 62 -68t62 68z" fill="${fill}"/></g>`).join('');
    },
    doorways({ a, b, ink }, r) {
        const colours = [ink, a, b, '#fff6dd', a];
        const lean = r(-9, 9);
        return colours.map((fill, i) => {
            const half = 78 - i * 15;
            return `<path d="M${n(100 - half + i * lean)} 300V${204 + i * 15}a${half} ${half - i} 0 0 1 ${half * 2} 0V300z" fill="${fill}"/>`;
        }).join('');
    },
    blocks({ a, b, ink }, r) {
        const fills = [a, b, ink];
        return repeat(12, i => {
            const x = (i % 4) * 50;
            const y = 150 + Math.floor(i / 4) * 50;
            const fill = fills[Math.floor(r(0, 3))];
            const turn = Math.floor(r(0, 4)) * 90;
            const shape = ['M0 0h50a50 50 0 0 1 -50 50z', 'M0 0h50L0 50z', 'M25 0a25 25 0 0 1 0 50a25 25 0 0 1 0 -50', 'M0 0h50v25H0z'][Math.floor(r(0, 4))];
            return `<path d="${shape}" fill="${fill}" transform="translate(${x} ${y}) rotate(${turn} 25 25)"/>`;
        });
    },
    pebbles({ a, b, ink }, r) {
        return repeat(13, i => `<ellipse cx="${n(r(0, 200))}" cy="${n(r(140, 295))}" rx="${n(r(14, 34))}" ry="${n(r(10, 22))}"
            fill="${[a, b, ink][i % 3]}" transform="rotate(${n(r(-25, 25))} 100 220)"/>`);
    }
};

/** Draw a genre's motif. The seed also mirrors it, swaps accents and tints the cloth. */
function jacketArtHTML(mark, seed) {
    const random = seededRandom(seed);
    const [mirror, swap, tint] = [random(), random(), random()];
    const colours = swap > 0.6 ? { ...mark, a: mark.b, b: mark.a } : mark;
    const wash = tint > 0.66 ? '#000' : tint > 0.33 ? '#fff' : 'none';
    return `<svg class="jacket-art" viewBox="0 0 200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 -200h200v500H0z" fill="${wash}" opacity="0.14"/>
        <g ${mirror > 0.5 ? 'transform="matrix(-1 0 0 1 200 0)"' : ''}>${JACKET_ART[mark.art](colours, random)}</g></svg>`;
}

// ---------------------------------------------------------------------------
// Things that end up on a bookshelf, all standing on y = 100
// ---------------------------------------------------------------------------
const OBJECTS = {
    cat: [120, `<g class="tail"><path d="M96 92q26 -6 16 -34" fill="none" stroke="#3a0b1d" stroke-width="9" stroke-linecap="round"/></g>
        <path d="M34 100q-4 -46 28 -52q38 0 38 52z" fill="#4a0f26"/>
        <path d="M22 46L20 14l16 12h16l16 -12l-2 32q-2 22 -22 22t-22 -22z" fill="#4a0f26"/>
        <path d="M24 22l1 12l8 -6zM64 22l-1 12l-8 -6z" fill="#ee86a6"/>
        <circle cx="35" cy="42" r="5.5" fill="#f9bf3b"/><circle cx="53" cy="42" r="5.5" fill="#f9bf3b"/>
        <path d="M35 38v8M53 38v8" stroke="#1d0510" stroke-width="2.5"/><path d="M41 50h6l-3 4z" fill="#ee86a6"/>
        <path d="M18 50l-12 -2M18 55l-11 3M70 50l12 -2M70 55l11 3" stroke="#4a0f26" stroke-width="1.5"/>
        <path d="M44 74v26M58 74v26" stroke="#7a2f4a" stroke-width="2"/><path d="M32 66q12 8 25 0" stroke="#c8102e" stroke-width="5" fill="none"/>
        <circle cx="45" cy="72" r="4" fill="#f9bf3b"/>`],
    lamp: [104, `<path d="M52 44v48" stroke="#b9811a" stroke-width="6"/><path d="M26 100q2 -12 26 -12t26 12z" fill="#b9811a"/>
        <ellipse class="bulb" cx="52" cy="46" rx="33" ry="6" fill="#fff3c4"/>
        <path class="shade" d="M34 6h36l16 40q-34 9 -68 0z" fill="#d6402b"/><path d="M34 6h36l2 5H32zM20 41l-2 5q34 9 68 0l-2 -5q-32 9 -64 0z" fill="#8f1d1a"/>
        <path d="M74 50v18" stroke="#b9811a" stroke-width="2"/><circle cx="74" cy="70" r="3" fill="#b9811a"/>`],
    // The tin of crackers found in every warung.
    tin: [84, `<path d="M14 14h56v10H14z" fill="#f9bf3b"/><circle cx="42" cy="10" r="6" fill="#c8102e"/>
        <path d="M8 24h68v76H8z" fill="#2447b5"/><path d="M8 24h68v8H8zM8 92h68v8H8z" fill="#c8102e"/>
        <circle cx="42" cy="62" r="25" fill="#fff"/><circle cx="42" cy="62" r="21" fill="#f7d9a0"/>
        <path d="M27 62q5 -12 10 0t10 0t10 0M31 71q5 -8 10 0t10 0M31 52q5 -8 10 0t10 0" fill="none" stroke="#d08f22" stroke-width="3" stroke-linecap="round"/>`],
    plant: [104, `<path d="M52 72Q50 40 30 26M52 72Q54 34 72 18M52 72Q66 52 90 50M52 72Q36 54 14 58" stroke="#123c30" stroke-width="3" fill="none"/>
        <path d="M30 30Q4 26 8 2Q36 4 30 30zM70 24Q60 -2 86 -8Q94 16 70 24z" fill="#1e5e4b"/>
        <path d="M84 52Q86 34 104 38Q104 58 84 52zM20 60Q0 62 -2 44Q18 40 20 60z" fill="#3f8f73"/>
        <path d="M46 44Q38 18 52 8Q62 26 46 44z" fill="#2f7d5b"/>
        <path d="M28 68h48l-6 32H34z" fill="#f47a3a"/><path d="M25 66h54v9H25z" fill="#c8531a"/>
        <path d="M34 84l6 6 6 -6 6 6 6 -6 6 6 5 -6" stroke="#ffe08a" stroke-width="3" fill="none"/>`],
    globe: [92, `<path d="M46 84v10M26 100h40l-6 -8H32z" stroke="#4a0f26" stroke-width="4" fill="#4a0f26"/>
        <path d="M46 6a38 38 0 1 1 -30 62" fill="none" stroke="#d08f22" stroke-width="5"/>
        <circle cx="46" cy="46" r="32" fill="#2f86c9"/>
        <path d="M22 28q10 -14 22 -8q2 12 -8 14q-2 12 -12 8zM52 24q18 0 22 14q-12 8 -18 2zM30 54q16 -6 20 6q-4 14 -12 14q-10 -8 -8 -20zM60 56q10 -4 14 2q-4 10 -12 10z" fill="#bcc836"/>`],
    coffee: [70, `<path d="M26 26q-6 -8 0 -14t0 -14M42 26q-6 -8 0 -14t0 -14" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.8"/>
        <path d="M10 34h46l-5 60H15z" fill="#fff" opacity="0.75"/><path d="M12 46h42l-3 46H16z" fill="#4b2212"/><path d="M15 80h36l-1 12H16z" fill="#24100a"/>
        <path d="M4 94h60l-6 6H10z" fill="#ee86a6"/>`],
    radio: [112, `<path d="M80 28L104 -8" stroke="#4a0f26" stroke-width="3"/><circle cx="104" cy="-8" r="4" fill="#c8102e"/>
        <rect x="6" y="28" width="100" height="68" rx="8" fill="#c8102e"/><path d="M16 96h10v4H16zM86 96h10v4H86z" fill="#4a0f26"/>
        <rect x="14" y="38" width="46" height="48" rx="4" fill="#4a0f26"/>
        <path d="M20 46h34M20 54h34M20 62h34M20 70h34M20 78h34" stroke="#f9bf3b" stroke-width="3"/>
        <rect x="68" y="38" width="30" height="16" rx="2" fill="#ffe9b8"/><path d="M80 38v16" stroke="#c8102e" stroke-width="2"/>
        <circle cx="75" cy="74" r="8" fill="#f9bf3b"/><circle cx="93" cy="74" r="6" fill="#ffe9b8"/><path d="M75 74v-7" stroke="#4a0f26" stroke-width="2.5"/>`],
    pile: [130, `<g><path d="M10 80h108v20H10z" fill="#2447b5"/><path d="M10 84h108M10 96h108" stroke="#fff" stroke-width="2"/>
        <path d="M22 62h88v18H22z" fill="#f47a3a"/><path d="M34 62v18M98 62v18" stroke="#ffe08a" stroke-width="5"/>
        <path d="M14 42h94v20H14z" fill="#1e5e4b"/><path d="M40 52h42" stroke="#f6ebcb" stroke-width="5"/>
        <path d="M30 26h74v16H30z" fill="#ee86a6"/><path d="M42 26v16" stroke="#7d1631" stroke-width="5"/>
        <path d="M18 14l82 -12 2 12 -82 12z" fill="#7d1631"/><path d="M38 14l40 -6" stroke="#fbdfcf" stroke-width="3"/></g>`],
    stamp: [110, `<path d="M42 8q14 -12 28 0q4 14 -6 26l2 24H46l2 -24Q38 22 42 8z" fill="#7d1631"/><path d="M50 10q4 -4 8 -2" stroke="#fbdfcf" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M22 56h68v18H22z" fill="#4a0f26"/><path d="M18 74h76v10H18z" fill="#c8102e"/>
        <path d="M6 88h100v12H6z" fill="#18223f"/><path d="M12 86h88v4H12z" fill="#5a3788"/>`],
    glass: [120, `<path d="M72 68L104 98" stroke="#4a0f26" stroke-width="13" stroke-linecap="round"/><path d="M78 74L100 94" stroke="#f47a3a" stroke-width="5" stroke-linecap="round"/>
        <circle cx="50" cy="44" r="38" fill="#fff" opacity="0.65"/><circle cx="50" cy="44" r="36" fill="none" stroke="#4a0f26" stroke-width="9"/>
        <path d="M28 36q6 -14 20 -16" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>`]
};

function objectHTML(name) {
    const [width, drawing] = OBJECTS[name];
    return `<svg class="object object-${name}" viewBox="0 0 ${width} 100" aria-hidden="true">${drawing}</svg>`;
}

// ---------------------------------------------------------------------------
// Tegel kunci, the patterned cement tiles of old Javanese houses
// ---------------------------------------------------------------------------
function floorHTML() {
    const quarter = `<path d="M0 0h24a24 24 0 0 1 -24 24z" class="t2"/><path d="M0 0h13a13 13 0 0 1 -13 13z" class="t3"/>
        <path d="M48 48Q24 44 27 27Q44 24 48 48z" class="t4"/><path d="M48 18L42 28 48 38z" class="t2"/><path d="M18 48L28 42 38 48z" class="t2"/>`;
    return `
        <svg class="floor" aria-hidden="true"><defs><pattern id="tegel" width="96" height="96" patternUnits="userSpaceOnUse" patternTransform="scale(0.6667)">
            <rect width="96" height="96" class="t1"/>
            ${['', 'translate(96 0) scale(-1 1)', 'translate(0 96) scale(1 -1)', 'translate(96 96) scale(-1 -1)'].map(place => `<g transform="${place}">${quarter}</g>`).join('')}
            <circle cx="48" cy="48" r="6" class="t3"/><path d="M0 0h96v96H0z" fill="none" class="grout"/>
        </pattern></defs><rect width="100%" height="100%" fill="url(#tegel)"/></svg>`;
}
