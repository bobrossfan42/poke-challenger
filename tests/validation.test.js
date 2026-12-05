import { describe, it, expect } from 'vitest';
import { validateEmail, validatePassword } from '../src/ui/pages/loginPage.js';
import { validateName, validateMessage } from '../src/ui/pages/contactPage.js';

describe('login form validation', () => {
  it('accepts valid emails', () => {
    expect(validateEmail('trainer@example.com')).toBeNull();
  });

  it('rejects malformed emails', () => {
    expect(validateEmail('not-an-email')).toBeTruthy();
    expect(validateEmail('missing@tld')).toBeTruthy();
    expect(validateEmail('')).toBeTruthy();
  });

  it('enforces a 6-character minimum password', () => {
    expect(validatePassword('abc123')).toBeNull();
    expect(validatePassword('short')).toBeTruthy();
    expect(validatePassword('')).toBeTruthy();
  });
});

describe('contact form validation', () => {
  it('requires a name of at least 2 characters', () => {
    expect(validateName('Ash')).toBeNull();
    expect(validateName(' A ')).toBeTruthy();
  });

  it('requires a message of at least 10 characters', () => {
    expect(validateMessage('Great project!')).toBeNull();
    expect(validateMessage('too short')).toBeTruthy();
  });
});