/* What everyone finds when they open Libly. Dates are days before or after today, so nothing goes stale. */
const PRESETS = {
    // The people you can sign in as. Their passwords are public, so use them nowhere else.
    signIns: { nadia: 'borrow-a-novel', ratih: 'stamp-the-date', cara: 'open-the-shelves' },

    // [id, name, account type, joined days ago]
    users: [
        [1, 'cara', 'admin', 460], [2, 'ratih', 'librarian', 431], [3, 'nadia', 'member', 402],
        [4, 'rafi', 'member', 377], [5, 'lintang', 'member', 350], [6, 'dewi', 'member', 298],
        [7, 'tobias', 'member', 214], [8, 'amara', 'member', 96]
    ],

    // [name, book, borrowed days ago, due in days]
    loans: [
        ['nadia', 68, 16, -2], ['nadia', 27, 13, 1], ['nadia', 90, 2, 12],
        ['ratih', 32, 5, 9], ['ratih', 58, 20, 10],
        ['cara', 34, 3, 4], ['cara', 63, 18, -4],
        ['rafi', 33, 6, 8], ['lintang', 33, 4, 17], ['dewi', 53, 8, 6], ['tobias', 1, 1, 6], ['amara', 77, 9, 12]
    ],

    // [name, book, borrowed days ago, kept for days, returned after days]
    returned: [
        ['nadia', 25, 41, 14, 12], ['nadia', 89, 70, 21, 24], ['nadia', 83, 95, 14, 14], ['nadia', 17, 140, 30, 22],
        ['ratih', 84, 38, 21, 19], ['ratih', 26, 88, 30, 27],
        ['cara', 7, 52, 14, 15], ['cara', 1, 77, 7, 6]
    ],

    // Books in the order they were added, newest last
    favorites: {
        nadia: [17, 89, 13, 27, 25, 68], ratih: [58, 26, 70, 84], cara: [1, 7, 63, 34, 61],
        rafi: [2, 34, 25], lintang: [45, 48, 13], dewi: [53, 58, 56], tobias: [61, 68, 25], amara: [77, 79]
    },

    collections: [
        { owner: 'nadia', name: 'Rainy season', description: 'Long ones, for when Jakarta floods again.', isPublic: true,
            books: [[28], [27, 'Start here'], [15], [16], [47, 'Fourth attempt'], [18], [19], [20]] },
        { owner: 'nadia', name: 'Read on the KRL', description: 'Short enough to finish between Bogor and Kota.', isPublic: false,
            books: [[45], [70], [99], [40], [100]] },
        { owner: 'ratih', name: 'Ask me at the desk', description: 'What I hand to people who say they don’t read.', isPublic: true,
            books: [[34], [56, 'Nobody guesses the ending'], [4], [84], [73], [75]] },
        { owner: 'ratih', name: 'Needs a new jacket', description: null, isPublic: false, books: [[62], [14], [49]] },
        { owner: 'cara', name: 'Lights on, please', description: 'Not after midnight.', isPublic: true,
            books: [[61], [49], [48], [55], [63, 'The house is the scary part']] },
        { owner: 'cara', name: 'Next up', description: null, isPublic: false, books: [[87], [71], [43], [33]] }
    ],

    // [name, book, stars, days ago, review]
    ratings: [
        ['nadia', 25, 5, 1, 'Spice must flow.'],
        ['cara', 34, 5, 3, 'Potatoes have never been this tense.'],
        ['ratih', 84, 5, 12, 'Rearranged how I think about everything since Tuesday.'],
        ['lintang', 46, 4, 19, 'River journey vibes.'],
        ['rafi', 2, 5, 24, 'Wit + romance perfection.'],
        ['dewi', 57, 4, 27, 'Foggy moor chills.'],
        ['lintang', 13, 4, 37, 'Gothic independence.'],
        ['tobias', 65, 4, 45, 'Lean and lethal.'],
        ['amara', 73, 4, 51, 'Moving ensemble.'],
        ['tobias', 69, 4, 55, 'Tiger on a lifeboat.'],
        ['dewi', 55, 5, 57, 'Lecter = iconic.'],
        ['nadia', 1, 5, 66, 'weirdly great'],
        ['dewi', 56, 5, 73, 'Christie at peak.'],
        ['amara', 79, 5, 78, 'Heartbreaking resilience.'],
        ['dewi', 51, 4, 81, 'Cozy and earnest.'],
        ['lintang', 14, 3, 91, 'Toxic love, iconic.'],
        ['amara', 81, 4, 99, 'Timey-wimey romance.'],
        ['rafi', 33, 4, 105, 'Cyberpunk blueprint.'],
        ['nadia', 28, 5, 109, 'Roshar is wild.'],
        ['lintang', 47, 3, 111, 'Obsessive & oceanic.'],
        ['nadia', 89, 5, 120, 'Should be required reading.'],
        ['tobias', 66, 5, 127, 'Charmingly sinister.'],
        ['cara', 1, 5, 132, 'spooky'],
        ['amara', 72, 3, 135, 'Haunting narrator.'],
        ['rafi', 40, 4, 145, 'Jazz-age tragedy.'],
        ['nadia', 27, 5, 153, 'Brutal, brilliant politics.'],
        ['rafi', 4, 4, 159, 'Fast & fierce dystopia.'],
        ['amara', 76, 4, 163, 'Awkward, honest, warm.'],
        ['rafi', 38, 5, 165, 'Still powerful.'],
        ['lintang', 49, 4, 174, 'Atmosphere for days.'],
        ['tobias', 68, 5, 181, 'Narrated by Death—wow.'],
        ['rafi', 34, 5, 186, 'Science + humor ftw.'],
        ['ratih', 70, 4, 189, 'I recommend it at the desk about once a day.'],
        ['nadia', 17, 5, 199, 'Comfort adventure classic.'],
        ['rafi', 35, 4, 207, 'Nerdy dopamine hit.'],
        ['rafi', 32, 4, 213, 'Big ideas, lean prose.'],
        ['tobias', 67, 5, 217, 'Devastating & tender.'],
        ['nadia', 19, 4, 219, 'Helm’s Deep rules.'],
        ['nadia', 20, 5, 228, 'Perfect finale.'],
        ['dewi', 53, 5, 235, 'Unreliable narrators—chef’s kiss.'],
        ['cara', 7, 5, 240, 'goated'],
        ['tobias', 62, 4, 243, 'Chilling reportage.'],
        ['nadia', 30, 4, 253, 'Gritty & funny.'],
        ['tobias', 63, 5, 261, 'Last night I dreamt…'],
        ['amara', 75, 5, 267, 'Bring tissues.'],
        ['tobias', 61, 5, 271, 'Hotel horror masterclass.'],
        ['amara', 74, 4, 273, 'Circus melancholy.'],
        ['lintang', 45, 5, 282, 'Tiny book, huge bite.'],
        ['dewi', 58, 5, 289, 'All-time reveal.'],
        ['nadia', 18, 5, 294, 'Epic start to the quest.'],
        ['tobias', 64, 4, 297, 'Hardboiled gold.'],
        ['dewi', 54, 3, 307, 'Pacey puzzle-box.'],
        ['nadia', 29, 4, 315, 'Heists + magic = yes.'],
        ['rafi', 1, 5, 321, 'Bleak & brilliant.'],
        ['lintang', 48, 5, 325, 'Birth of SF + horror.'],
        ['nadia', 26, 4, 327, 'Kvothe’s origin hits.'],
        ['rafi', 31, 5, 336, 'Mind games on hard mode.'],
        ['tobias', 70, 3, 343, 'Simple fable, big vibes.'],
        ['dewi', 59, 4, 348, 'Messy suburban secrets.'],
        ['dewi', 60, 4, 351, 'Addictive commuter noir.'],
        ['lintang', 50, 4, 361, 'Beauty with a price.'],
        ['dewi', 52, 5, 369, 'Compulsively twisty.'],
        ['amara', 71, 4, 375, 'Bleak beauty.'],
        ['lintang', 43, 4, 379, 'Holden gonna Holden.'],
        ['lintang', 44, 4, 381, 'Cold, clinical, chilling.'],
        ['ratih', 26, 5, 390, 'Came for the magic school, stayed for the prose.'],
        ['nadia', 83, 4, 397, 'Read it in one weekend.'],
        ['amara', 77, 5, 402, 'Sisters in wartime.'],
        ['amara', 78, 5, 405, 'Luminous prose.']
    ]
};
