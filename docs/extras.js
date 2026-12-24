/* What this copy adds to the pages: three people to sign in as, and a way to start over. */
(() => {
    const form = document.getElementById('loginForm');
    if (form) {
        library.signIns().then(people => {
            if (!people.length) return;
            form.insertAdjacentHTML('afterbegin', `
                <fieldset class="choices">
                    <legend>Sign in as</legend>
                    ${people.map((person, i) => `
                        <label><input type="radio" name="person" value="${i}" ${i ? '' : 'checked'}>
                        <span>${esc(person.username)} (${esc(person.role)})</span></label>`).join('')}
                </fieldset>`);
            const fill = () => {
                const person = people[Number(form.person.value)];
                form.username.value = person.username;
                form.password.value = person.password;
            };
            form.querySelector('.choices').addEventListener('change', fill);
            fill();
        });
    }

    const footer = document.getElementById('siteFooter');
    footer.insertAdjacentHTML('beforeend', `
        <p class="session-note">Try anything. Your changes last until you close this tab.
            <button type="button" class="text-btn">Start over</button></p>`);
    footer.querySelector('.session-note button').addEventListener('click', async () => {
        const sure = await confirmAction({
            title: 'Start over?',
            message: 'Everything you changed goes back to how it was, and you’ll be signed out.',
            action: 'Start over',
            cancel: 'Keep my changes'
        });
        if (!sure) return;
        library.startOver();
        location.href = 'index.html';
    });
})();
