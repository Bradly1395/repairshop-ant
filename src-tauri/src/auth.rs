//! Password hashing with Argon2id (PHC string format, random per-password salt).

use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};

const MIN_PASSWORD_LEN: usize = 6;

/// Hash a plaintext password. Returns a PHC string such as `$argon2id$v=19$m=19456,t=2,p=1$...`.
#[tauri::command]
pub fn hash_password(password: String) -> Result<String, String> {
    if password.chars().count() < MIN_PASSWORD_LEN {
        return Err(format!(
            "Password must be at least {MIN_PASSWORD_LEN} characters."
        ));
    }
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| format!("Failed to hash password: {e}"))
}

/// Verify a plaintext password against a stored PHC hash. Malformed hashes simply fail.
#[tauri::command]
pub fn verify_password(password: String, hash: String) -> bool {
    match PasswordHash::new(&hash) {
        Ok(parsed) => Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .is_ok(),
        Err(_) => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip() {
        let h = hash_password("secret123".into()).unwrap();
        assert!(h.starts_with("$argon2id$"));
        assert!(verify_password("secret123".into(), h.clone()));
        assert!(!verify_password("wrong".into(), h));
    }

    #[test]
    fn rejects_short() {
        assert!(hash_password("abc".into()).is_err());
    }
}
