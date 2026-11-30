// pravidla registračního formuláře; odpovídají validaci v backendu (StrongPasswordValidator, UserRegistrationDto)

export type PasswordRuleKey = 'length' | 'upper' | 'number';

export const PASSWORD_RULES: { key: PasswordRuleKey; test: (password: string) => boolean }[] = [
  { key: 'length', test: (password) => password.length >= 8 },
  { key: 'upper', test: (password) => /[A-Z]/.test(password) },
  { key: 'number', test: (password) => /[0-9]/.test(password) },
];

export const meetsPasswordRules = (password: string) => PASSWORD_RULES.every((rule) => rule.test(password));

// síla hesla 0–4: 0 prázdné, 1 nesplňuje pravidla, 2 splňuje, 3–4 navíc délka 12+ nebo malá písmena se speciálním znakem
export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

export const passwordStrength = (password: string): PasswordStrength => {
  if (!password) return 0;
  if (!meetsPasswordRules(password)) return 1;
  let score = 2;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return score as PasswordStrength;
};

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_PATTERN = /^[A-Za-z0-9._-]+$/;

export const isUsernameFormatValid = (username: string) =>
  username.length >= USERNAME_MIN && username.length <= USERNAME_MAX && USERNAME_PATTERN.test(username);

// návrh uživatelského jména z celého jména: „Jana Nováková“ → „jana.novakova“
export const suggestUsername = (fullName: string) =>
  fullName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/([._-])[._-]+/g, '$1')
    .replace(/^[._-]+/, '')
    .slice(0, USERNAME_MAX)
    .replace(/[._-]+$/, '');

// počet dní v měsíci (month 0–11)
export const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

// datum ve tvaru YYYY-MM-DD podle místního času (toISOString by kolem půlnoci posunul den)
export const toIsoDate = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
