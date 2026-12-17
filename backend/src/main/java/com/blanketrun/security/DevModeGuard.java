package com.blanketrun.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component("devModeGuard")
public class DevModeGuard {
    @Value("${blanketrun.auth.dev-mode:true}")
    private boolean devMode;

    public boolean isEnabled() {
        return devMode;
    }
}

