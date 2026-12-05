/**
 * Contact page — project information and feedback form with validation.
 * Feedback submission is a UI placeholder now; a backend (e.g. Firestore
 * or email) can be wired in a later phase without changing the form.
 */

import { notice } from '../../components/notice.js';
import { validateEmail } from './loginPage.js';

export function validateName(value) {
  return value.trim().length >= 2 ? null : 'Please enter your name (at least 2 characters).';
}

export function validateMessage(value) {
  return value.trim().length >= 10
    ? null
    : 'Message should be at least 10 characters so we can use the feedback.';
}

/**
 * @param {HTMLElement} el
 */
export function renderContactPage(el) {
  el.innerHTML = '';

  // .contact-page wrapper: entrance animations hang off this root class.
  const page = document.createElement('div');
  page.className = 'contact-page';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  heading.innerHTML = `
    <h1>About &amp; Contact</h1>
    <p>Pokemon Battle Lab is a browser-based Gym Challenge simulator with
    Generation III battle mechanics. Built as a course project with
    vanilla JavaScript, Vite, Firebase, and AI-assisted development.</p>
  `;
  page.appendChild(heading);

  const grid = document.createElement('div');
  grid.className = 'contact-grid';

  grid.appendChild(renderInfo());
  grid.appendChild(renderFeedbackForm());

  page.appendChild(grid);
  el.appendChild(page);
}

function renderInfo() {
  const panel = document.createElement('div');
  panel.className = 'panel contact-info';
  panel.innerHTML = `
    <h2>Project information</h2>
    <p><strong>What is this?</strong> A standalone Pokémon Gym Challenge
    simulator: pick a gym, prepare a team of three, manage limited recovery
    items, and fight through two Gym Trainers and the Gym Leader.</p>
    <p><strong>Mechanics:</strong> Generation III (FireRed/LeafGreen) battle
    rules, presented with Generation V animated sprites.</p>
    <p class="muted">This is a fan-made student project. Pokémon is a trademark
    of Nintendo. Not affiliated with Nintendo or The Pokémon Company.</p>
  `;
  return panel;
}

function renderFeedbackForm() {
  const panel = document.createElement('div');
  panel.className = 'panel contact-feedback';

  const h = document.createElement('h2');
  h.textContent = 'Feedback';
  panel.appendChild(h);

  const form = document.createElement('form');
  form.className = 'form';
  form.noValidate = true;

  const nameField = makeField(form, 'Name', 'text');
  const emailField = makeField(form, 'Email', 'email');

  const msgField = document.createElement('div');
  msgField.className = 'form__field';
  const msgLabel = document.createElement('label');
  msgLabel.className = 'form__label';
  msgLabel.textContent = 'Message';
  const msg = document.createElement('textarea');
  msg.className = 'form__textarea';
  msg.rows = 4;
  const msgErr = document.createElement('span');
  msgErr.className = 'form__error';
  msgField.append(msgLabel, msg, msgErr);
  form.appendChild(msgField);

  const status = document.createElement('p');
  status.className = 'form__error';
  form.appendChild(status);

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'btn btn--primary';
  submit.textContent = 'Send feedback';
  form.appendChild(submit);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    status.textContent = '';

    const nameErr = validateName(nameField.input.value);
    const emailErr = validateEmail(emailField.input.value.trim());
    const messageErr = validateMessage(msg.value);

    nameField.setError(nameErr);
    emailField.setError(emailErr);
    msgField.querySelector('.form__error').textContent = messageErr ?? '';

    if (nameErr || emailErr || messageErr) return;

    // Placeholder submission — real storage wired in a later phase.
    status.className = 'form__error';
    status.style.color = 'var(--color-success)';
    status.textContent = 'Thanks! (Feedback storage arrives in a later phase — nothing was sent yet.)';
    form.reset();
  });

  panel.appendChild(form);
  panel.appendChild(
    notice('Feedback is validated in the browser; delivery is wired up in a later phase.', 'info'),
  );
  return panel;
}

function makeField(form, label, type) {
  const field = document.createElement('div');
  field.className = 'form__field';
  const id = `c-${label.toLowerCase()}`;
  const lab = document.createElement('label');
  lab.className = 'form__label';
  lab.htmlFor = id;
  lab.textContent = label;
  const input = document.createElement('input');
  input.className = 'form__input';
  input.id = id;
  input.type = type;
  const err = document.createElement('span');
  err.className = 'form__error';
  field.append(lab, input, err);
  form.appendChild(field);
  return {
    input,
    setError(msg) {
      err.textContent = msg ?? '';
      input.classList.toggle('form__input--invalid', Boolean(msg));
    },
  };
}