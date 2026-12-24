const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');

/** Only follow `next` to a page of this site. */
function nextPage() {
    const next = new URLSearchParams(location.search).get('next') || '';
    return /^[a-z_]+\.html(\?|$)/i.test(next) ? next : 'dashboard.html';
}

function showError(form, message) {
    const box = form.querySelector('.form-error');
    box.textContent = message;
    box.hidden = !message;
}

async function signIn(username, password) {
    session.save(await api('/users/login', { method: 'POST', body: { username, password } }));
    location.href = nextPage();
}

function onSubmit(form, task) {
    form.addEventListener('submit', async event => {
        event.preventDefault();
        const button = form.querySelector('[type="submit"]');
        showError(form, '');
        button.disabled = true;
        try {
            await task(form.username.value.trim(), form.password.value);
        } catch (error) {
            showError(form, error.message);
        } finally {
            button.disabled = false;
        }
    });
}

if (loginForm) onSubmit(loginForm, signIn);

if (registerForm) {
    onSubmit(registerForm, async (username, password) => {
        if (password !== registerForm.confirmPassword.value) throw new Error('The two passwords don’t match.');
        await api('/users', { method: 'POST', body: { username, password } });
        await signIn(username, password);
    });

    const cardName = document.getElementById('cardName');
    registerForm.username.addEventListener('input', () => {
        cardName.textContent = registerForm.username.value.trim() || 'Your name';
    });
    document.getElementById('cardSince').textContent =
        `Member since ${formatDate(new Date(), { month: 'long', year: 'numeric' })}`;
}

document.querySelectorAll('[data-reveal]').forEach(button => {
    button.addEventListener('click', () => {
        const input = document.getElementById(button.dataset.reveal);
        const reveal = input.type === 'password';
        input.type = reveal ? 'text' : 'password';
        button.textContent = reveal ? 'Hide' : 'Show';
        button.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    });
});
