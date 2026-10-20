// Keep these rules in sync with frontend/src/utils/password.ts
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;

const rules = [
    { text: `at least ${PASSWORD_MIN_LENGTH} characters`, test: (p) => p.length >= PASSWORD_MIN_LENGTH },
    { text: `at most ${PASSWORD_MAX_LENGTH} characters`, test: (p) => p.length <= PASSWORD_MAX_LENGTH },
    { text: "one lowercase letter", test: (p) => /[a-z]/.test(p) },
    { text: "one uppercase letter", test: (p) => /[A-Z]/.test(p) },
    { text: "one number", test: (p) => /[0-9]/.test(p) },
    // Anything that is not a letter, a number or a space: ! @ # $ % & * ( ) - _ + = ? ...
    { text: "one special character", test: (p) => /[^\p{L}\p{N}\s]/u.test(p) }
];

// Returns the list of requirements the password does NOT meet (empty = valid)
export const failedPasswordRules = (password) =>
    rules.filter((rule) => !rule.test(password)).map((rule) => rule.text);
