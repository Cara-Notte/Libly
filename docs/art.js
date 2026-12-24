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
    cat: [124, `<g class="tail"><path d="M90 93Q113 95 113 76"/><g class="tail-tip"><path d="M113 76Q113 61 101 59"/></g></g>
        <g class="cat-body">
            <path class="fur" d="M29 56C27 72 24 86 25 100H93C105 84 99 61 80 55C72 52 65 52 59 55z"/>
            <path class="fur-line" d="M71 99C64 86 72 71 86 73M44 82V98"/>
            <path class="fur-pale" d="M26 100q0 -7 8.5 -7t9 7zM45 100q0 -7 9 -7t9 7zM66 100q1 -6 9 -6t10 6z"/>
            <path class="collar" d="M26.5 63Q44 76 63 61.500L64.5 67.500Q45 84 25.5 70z"/>
            <path class="collar-edge" d="M26 68.500Q45 82 64 66"/>
            <g class="bell"><circle cx="45" cy="78" r="5"/><path d="M41 77.500h8M45 79.500v2.5"/></g>
        </g>
        <g class="cat-head">
            <g class="ear ear-left"><path class="fur" d="M20 43L18.5 13.500Q18.5 10 21.5 12L41 25z"/><path class="ear-in" d="M24 30L23 18.500L33 26z"/></g>
            <g class="ear ear-right"><path class="fur" d="M68 43L69.5 13.500Q69.5 10 66.5 12L47 25z"/><path class="ear-in" d="M64 30L65 18.500L55 26z"/></g>
            <path class="fur" d="M44 22C60 22 69.5 30 69.5 43C69.5 58 58 66.5 44 66.500S18.5 58 18.5 43C18.5 30 28 22 44 22z"/>
            <g class="eyes"><circle cx="33" cy="42" r="6.3"/><circle cx="55" cy="42" r="6.3"/>
                <g class="look"><ellipse class="pupil" cx="33" cy="42" rx="4.2" ry="5"/><ellipse class="pupil" cx="55" cy="42" rx="4.2" ry="5"/>
                <circle class="glint" cx="35" cy="39.5" r="1.3"/><circle class="glint" cx="57" cy="39.5" r="1.3"/></g></g>
            <path class="eyes-shut" d="M27 42q6 5 12 0M49 42q6 5 12 0"/>
            <path class="fur-pale" d="M44 51.500C49 48.5 56 51 55 56C54 60.5 47 61 44 57.500C41 61 34 60.5 33 56C32 51 39 48.5 44 51.500z"/>
            <path class="nose" d="M40.8 50.500h6.400L44 54.200z"/><path class="fur-line" d="M44 54v2.8"/>
            <path class="whiskers" d="M36.5 54.500Q24 50 9 52M36 56.500Q24 56 10.5 61M37 52.500Q25 45.5 11 44M51.5 54.500Q64 50 79 52M52 56.500Q64 56 77.5 61M51 52.500Q63 45.5 77 44"/>
        </g>`],
    lamp: [104, `<path d="M52 44v48" stroke="#b9811a" stroke-width="6"/><path d="M26 100q2 -12 26 -12t26 12z" fill="#b9811a"/>
        <g class="pull"><path d="M74 44v28" stroke="#b9811a" stroke-width="2" stroke-dasharray="1.5 1.2"/><circle cx="74" cy="75" r="4" fill="#b9811a"/><circle cx="73" cy="73.8" r="1.2" fill="#ffe08a"/></g>
        <g class="lampshade"><ellipse class="bulb" cx="52" cy="46" rx="33" ry="6" fill="#fff3c4"/>
        <path class="shade" d="M34 6h36l16 40q-34 9 -68 0z" fill="#d6402b"/><path d="M34 6h36l2 5H32zM20 41l-2 5q34 9 68 0l-2 -5q-32 9 -64 0z" fill="#8f1d1a"/></g>
        <path class="grab" d="M62 40h24v44H62z" fill="none"/>`],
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
    // Four books lying flat and one turned to show its pages.
    pile: [130, `<rect x="6" y="80" width="116" height="20" rx="3" fill="#2447b5"/><path d="M15 80v20M20 80v20M108 80v20M113 80v20" stroke="#f9bf3b" stroke-width="2"/><path d="M40 90h48" stroke="#fff6dd" stroke-width="5"/>
        <rect x="16" y="61" width="98" height="19" rx="3" fill="#f47a3a"/><path d="M26 61v19M104 61v19" stroke="#4a0f26" stroke-width="4"/><rect x="42" y="65" width="46" height="11" rx="1.5" fill="#ffe9b8"/><path d="M48 70.500h34" stroke="#4a0f26" stroke-width="2.5"/>
        <path d="M14 44h96v15H14z" fill="#fff3d6"/><path d="M14 47.500h96M14 51h96M14 54.500h96" stroke="#d9c39a" stroke-width="1"/><path d="M11 41h99a2 2 0 0 1 0 4H11zM11 57h99a2 2 0 0 1 0 4H11z" fill="#1e5e4b"/><path d="M12 41v20" stroke="#174a3b" stroke-width="5" stroke-linecap="round"/>
        <path d="M88 52v22l3.5 -4 3.5 4V52z" fill="#c8102e"/>
        <rect x="24" y="26" width="84" height="15" rx="3" fill="#ee86a6"/><path d="M33 26v15M37 26v15M95 26v15M99 26v15" stroke="#7d1631" stroke-width="1.8"/><path d="M48 33.500h36" stroke="#7d1631" stroke-width="3.5"/>
        <rect x="18" y="11" width="78" height="15" rx="3" fill="#a81f3d"/><path d="M27 11v15M87 11v15" stroke="#fbdfcf" stroke-width="3"/><path d="M40 18.500h34" stroke="#fbdfcf" stroke-width="3.5"/>
        <g fill="#fff" opacity="0.26"><path d="M8 82h112v4H8zM18 63h94v3.500H18zM26 28h80v3H26zM20 13h74v3H20z"/></g>
        <g opacity="0.24"><path d="M8 94h112v6H8zM18 75h94v5H18zM26 37h80v4H26zM20 22h74v4H20z"/></g>`],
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

/** The cat follows the pointer with its eyes. */
function wakeCat() {
    const cat = document.querySelector('.object-cat');
    if (!cat || cat.dataset.awake) return;
    cat.dataset.awake = 'yes';
    addEventListener('pointermove', event => {
        const box = cat.getBoundingClientRect();
        if (!box.width) return;
        const x = event.clientX - (box.left + box.width * 0.35);
        const y = event.clientY - (box.top + box.height * 0.42);
        const far = Math.max(Math.hypot(x, y), 60);
        cat.style.setProperty('--look-x', `${n(x / far * 1.9)}px`);
        cat.style.setProperty('--look-y', `${n(y / far * 1.4)}px`);
    }, { passive: true });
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
