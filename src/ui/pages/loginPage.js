/**
 * Login page — registration, sign in, logout, password reset.
 *
 * Phase 1: full UI with client-side validation. Authentication is mocked
 * (in-memory session). Phase 5 wires this to Firebase Authentication;
 * the form structure and validation carry over unchanged.
 */

import { notice } from '../../components/notice.js';
import { signIn, getSession, signOut } from '../../state/session.js';
import { firebaseEnabled, getFirebase, mapAuthError } from '../../state/firebase.js';
import { getGymConfig } from '../../state/challenge.js';
import { badgeCounts, listRuns } from '../../state/history.js';
import { gymBadgeArt } from '../../components/gymBadgeArt.js';
import { ROUTES, navigate } from '../router.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value) {
  return EMAIL_RE.test(value) ? null : 'Enter a valid email address.';
}

export function validatePassword(value) {
  if (value.length < 6) return 'Password must be at least 6 characters.';
  return null;
}

/**
 * Render the Login page into a content element.
 * @param {HTMLElement} el
 */
export function renderLoginPage(el) {
  el.innerHTML = '';

  // .auth-page wrapper: entrance animations hang off this root class.
  const page = document.createElement('div');
  page.className = 'auth-page';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>Trainer Account</h1>
    <p>${
      firebaseEnabled()
        ? 'Sign in to sync your badge case and battle records across devices.'
        : 'Sign in to save teams and battle records. Authentication connects to Firebase in Phase 5 — for now the session is local to this tab.'
    }</p>
  `;
  page.appendChild(heading);

  // Signed-in state: account panel with logout.
  if (getSession()) {
    page.appendChild(renderSignedIn());
  } else {
    page.appendChild(renderAuthForm());
  }

  // Badge case + run history: the persistent record, shown in both states
  // (device-local until Firebase account sync lands in Phase 5).
  page.appendChild(renderHistorySection());
  el.appendChild(page);
}

function renderSignedIn() {
  const panel = document.createElement('div');
  panel.className = 'panel auth-card auth-signed-in';

  const session = getSession();
  const p = document.createElement('p');
  p.append('Signed in as ');
  const email = document.createElement('span');
  email.className = 'auth-signed-in__email';
  email.textContent = session.email;
  p.append(email, firebaseEnabled() ? '.' : ' (mock session).');
  panel.appendChild(p);

  const btn = document.createElement('button');
  btn.className = 'btn btn--danger';
  btn.textContent = 'Log out';
  btn.addEventListener('click', () => {
    signOut();
    renderLoginPage(document.querySelector('.app-main'));
  });
  panel.appendChild(btn);

  return panel;
}

function renderAuthForm() {
  const wrap = document.createElement('div');

  wrap.appendChild(
    notice(
      firebaseEnabled()
        ? 'Firebase Authentication is live: registration, sign-in, password reset, and persistent sessions.'
        : 'Firebase Authentication (registration, password reset, persistence) is integrated in Phase 5. ' +
            'The form below validates input now and creates a mock session.',
      'info',
    ),
  );

  // Mode toggle: sign in / register (segmented control).
  const tabs = document.createElement('div');
  tabs.className = 'auth-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Account mode');
  let mode = 'signin';
  const tabButtons = {};
  for (const [key, label] of [['signin', 'Sign In'], ['register', 'Register']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'auth-tab';
    b.textContent = label;
    b.addEventListener('click', () => {
      mode = key;
      for (const [k, btn] of Object.entries(tabButtons)) {
        btn.classList.toggle('auth-tab--active', k === mode);
      }
      // Confirm-password only applies when registering.
      confirmField.el.hidden = mode !== 'register';
      submit.textContent = mode === 'register' ? 'Create Account' : 'Sign In';
      message.textContent = '';
    });
    tabButtons[key] = b;
    tabs.appendChild(b);
  }
  tabButtons.signin.classList.add('auth-tab--active');
  wrap.appendChild(tabs);

  const form = document.createElement('form');
  form.className = 'form panel auth-card';
  form.noValidate = true;

  const emailField = makeField(form, 'Email', 'email');
  const passwordField = makeField(form, 'Password', 'password');
  const confirmField = makeField(form, 'Confirm password', 'password');
  confirmField.el.hidden = true; // sign-in mode is the default

  const actions = document.createElement('div');
  actions.className = 'form__actions auth-actions';

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'btn btn--primary';
  // Label lives on the button from first render (it used to appear only
  // after a successful sign-in, leaving an unlabeled nub beside reset).
  submit.textContent = 'Sign In';
  actions.appendChild(submit);

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'btn';
  reset.textContent = 'Forgot password?';
  reset.addEventListener('click', async () => {
    message.textContent = '';
    message.className = 'form__error';
    if (!firebaseEnabled()) {
      message.textContent =
        'Password reset emails are sent by Firebase Authentication once it is integrated in Phase 5.';
      return;
    }
    const email = emailField.input.value.trim();
    try {
      const { auth } = await getFirebase();
      const { sendPasswordResetEmail } = await import('firebase/auth');
      await sendPasswordResetEmail(auth, email);
      message.className = 'form__error form__error--ok';
      message.textContent = `Reset email sent to ${email}.`;
    } catch (err) {
      message.textContent = mapAuthError(err);
    }
  });
  actions.appendChild(reset);

  form.appendChild(actions);

  const message = document.createElement('p');
  message.className = 'form__error';
  message.setAttribute('role', 'alert');
  form.appendChild(message);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    message.textContent = '';

    const emailErr = validateEmail(emailField.input.value.trim());
    const pwErr = validatePassword(passwordField.input.value);
    let bad = false;

    emailField.setError(emailErr);
    if (emailErr) bad = true;

    if (mode === 'register') {
      const confirmErr =
        passwordField.input.value !== confirmField.input.value
          ? 'Passwords do not match.'
          : pwErr;
      passwordField.setError(pwErr);
      confirmField.setError(confirmErr && confirmField.input.value ? confirmErr : null);
      if (pwErr || confirmErr) bad = true;
    } else {
      passwordField.setError(pwErr && passwordField.input.value ? pwErr : null);
      if (pwErr && passwordField.input.value) bad = true;
    }

    if (bad) return;

    submit.disabled = true;
    const res = await signIn(emailField.input.value.trim(), passwordField.input.value, {
      register: mode === 'register',
    });
    submit.disabled = false;
    if (!res.ok) {
      message.textContent = res.error ?? 'Sign-in failed. Please try again.';
      return;
    }
    submit.textContent = firebaseEnabled()
      ? mode === 'register'
        ? 'Account created'
        : 'Signed in'
      : mode === 'register'
        ? 'Account created (mock)'
        : 'Signed in (mock)';
    setTimeout(() => navigate(ROUTES.PROJECT), 300);
  });

  wrap.appendChild(form);
  return wrap;
}

/**
 * Badge case + run history (Phase 5 prep): the stacked badge ledger and
 * the newest-first record of finished challenges. Device-local storage
 * today; Firebase account sync swaps the source, not this markup.
 */
function renderHistorySection() {
  const wrap = document.createElement('div');
  wrap.className = 'history-section panel';

  const h2 = document.createElement('h2');
  h2.textContent = 'Badge Case & Run History';
  wrap.appendChild(h2);

  const note = document.createElement('p');
  note.className = 'muted';
  note.textContent = firebaseEnabled()
    ? getSession()
      ? 'Synced to your Firebase account.'
      : 'Sign in to sync your badge case across devices.'
    : 'Saved on this device. Account-synced history arrives with Firebase (Phase 5).';
  wrap.appendChild(note);

  // Badge case: every gym with a ledgered badge, each with its stack count.
  const shelf = document.createElement('div');
  shelf.className = 'badge-case';
  let anyBadge = false;
  for (const [gymId, count] of Object.entries(badgeCounts())) {
    const gym = getGymConfig(gymId);
    if (!gym || count <= 0) continue;
    anyBadge = true;
    const item = document.createElement('div');
    item.className = 'badge-case__item';
    item.appendChild(gymBadgeArt(gym.gym.badge));
    const name = document.createElement('span');
    name.className = 'badge-case__name';
    name.textContent = gym.gym.badge;
    item.appendChild(name);
    const chip = document.createElement('span');
    chip.className = 'badge-case__count data-mono';
    chip.textContent = `×${count}`;
    item.appendChild(chip);
    shelf.appendChild(item);
  }
  if (!anyBadge) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No badges yet — win a Gym Challenge to start your case.';
    shelf.appendChild(empty);
  }
  wrap.appendChild(shelf);

  // Run history: newest first, capped for sanity.
  const runs = listRuns();
  const list = document.createElement('ul');
  list.className = 'history-list';
  for (const run of runs.slice(0, 20)) {
    const gym = getGymConfig(run.gymId);
    const li = document.createElement('li');
    li.className =
      run.outcome === 'won' ? 'history-list__win' : 'history-list__loss';
    const date = run.endedAt ? new Date(run.endedAt) : null;
    const when =
      date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : '—';
    li.textContent =
      `${when} — ${gym ? gym.gym.name : run.gymId}: ` +
      (run.outcome === 'won' ? 'Victory' : 'Defeat') +
      (run.badgeAwarded && gym ? ` — ${gym.gym.badge} earned` : '');
    list.appendChild(li);
  }
  if (!runs.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No runs recorded yet.';
    list.appendChild(li);
  }
  wrap.appendChild(list);

  return wrap;
}

/**
 * Create a labeled input field with an error slot.
 * @returns {{ input: HTMLInputElement, setError: (msg: string|null) => void }}
 */
function makeField(form, label, type) {
  const field = document.createElement('div');
  field.className = 'form__field';

  const id = `f-${label.toLowerCase().replace(/\W+/g, '-')}`;
  const lab = document.createElement('label');
  lab.className = 'form__label';
  lab.htmlFor = id;
  lab.textContent = label;

  const input = document.createElement('input');
  input.className = 'form__input';
  input.id = id;
  input.type = type;
  input.autocomplete = type === 'email' ? 'email' : 'current-password';

  const err = document.createElement('span');
  err.className = 'form__error';

  field.append(lab, input, err);
  form.insertBefore(field, form.querySelector('.form__actions'));

  return {
    el: field,
    input,
    setError(msg) {
      err.textContent = msg ?? '';
      input.classList.toggle('form__input--invalid', Boolean(msg));
    },
  };
}