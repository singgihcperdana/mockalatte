package com.mockalatte.entity;

public enum UserRole {
    ADMIN,
    DEVELOPER;

    public String authority() {
        return "ROLE_" + name();
    }
}
