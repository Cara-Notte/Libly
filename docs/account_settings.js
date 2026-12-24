const profileForm = document.getElementById('profileForm');
const passwordForm = document.getElementById('passwordForm');
const deleteForm = document.getElementById('deleteAccountForm');

async function loadProfile() {
    try {
        const profile = await api('/me/profile');
        profileForm.username.value = profile.username || '';
        profileForm.email.value = profile.email || '';
        document.getElementById('accountFacts').textContent =
            `You joined on ${formatDate(profile.created_at)} and your account type is ${profile.role || 'member'}.`;
    } catch (error) {
        notify(error.message, 'error');
    }
}

profileForm.addEventListener('submit', event => {
    event.preventDefault();
    submitting(profileForm, async () => {
        const username = profileForm.username.value.trim();
        await api('/me/profile', {
            method: 'PUT',
            body: { username, email: profileForm.email.value.trim() || null }
        });
        sessionStorage.setItem('currentUser', username);
        document.querySelector('.account summary').textContent = username;
        notify('Profile saved.');
    });
});

function checkPasswordsMatch() {
    const { newPassword, confirmNewPassword } = passwordForm;
    confirmNewPassword.setCustomValidity(
        confirmNewPassword.value && confirmNewPassword.value !== newPassword.value ? 'The new passwords don’t match.' : ''
    );
}
passwordForm.addEventListener('input', checkPasswordsMatch);
passwordForm.addEventListener('submit', event => {
    event.preventDefault();
    submitting(passwordForm, async () => {
        await api('/me/password', {
            method: 'PUT',
            body: { currentPassword: passwordForm.currentPassword.value, newPassword: passwordForm.newPassword.value }
        });
        passwordForm.reset();
        notify('Password changed.');
    });
});

deleteForm.addEventListener('submit', async event => {
    event.preventDefault();
    const sure = await confirmAction({
        title: 'Delete your account?',
        message: 'Your profile, ratings, reviews, favorites, collections and loan history will be gone for good.',
        action: 'Delete account',
        cancel: 'Keep my account'
    });
    if (!sure) return;
    submitting(deleteForm, async () => {
        await api('/me/account', { method: 'DELETE', body: { password: deleteForm.password.value } });
        session.clear();
        location.href = 'index.html';
    });
});

if (requireSignIn()) loadProfile();
