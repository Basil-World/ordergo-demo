// Friendly text for errors returned by the Better Auth client.
export function authErrorMessage(error: { status?: number; code?: string; message?: string }) {
    if (error.status === 429) return "Too many attempts. Please wait a minute and try again.";
    switch (error.code) {
        case "INVALID_EMAIL_OR_PASSWORD":
            return "That email and password do not match.";
        case "INVALID_USERNAME_OR_PASSWORD":
            return "That username and password do not match.";
        case "USERNAME_TOO_SHORT":
        case "USERNAME_TOO_LONG":
        case "INVALID_USERNAME":
            return "That username and password do not match.";
        case "USER_ALREADY_EXISTS":
        case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
            return "An account with this email already exists. Sign in instead, or reset your password.";
        case "PASSWORD_TOO_SHORT":
            return "Use at least 8 characters for your password.";
        case "INVALID_TOKEN":
            return "This link has expired or was already used. Ask for a new one.";
    }
    return error.message || "Something went wrong. Please try again.";
}

export function GoogleIcon() {
    return (
        <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden>
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
        </svg>
    );
}
