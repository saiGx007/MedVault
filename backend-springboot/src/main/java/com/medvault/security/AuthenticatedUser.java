package com.medvault.security;

public record AuthenticatedUser(
        String uid,
        String email,
        String displayName,
        boolean emailVerified,
        boolean admin
) {}
