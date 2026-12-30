import { beforeEach, describe, expect, it } from "vitest";
import {
  __resetLoginThrottleForTests,
  clearLoginFailures,
  isLoginTemporarilyLocked,
  recordFailedLoginAttempt,
} from "@/services/auth-service/login-throttle";

describe("login-throttle (supplementary brute-force protection)", () => {
  beforeEach(() => {
    __resetLoginThrottleForTests();
  });

  it("allows 4 consecutive failures and locks on the 5th attempt for 60 seconds", () => {
    const start = 1_000_000;
    for (let i = 1; i <= 4; i++) {
      const res = recordFailedLoginAttempt("alice", "10.0.0.1", start + i * 1000);
      expect(res.locked).toBe(false);
      expect(isLoginTemporarilyLocked("alice", "10.0.0.1", start + i * 1000)).toBe(false);
    }

    const fifth = recordFailedLoginAttempt("alice", "10.0.0.1", start + 5000);
    expect(fifth.locked).toBe(true);
    expect(isLoginTemporarilyLocked("alice", "10.0.0.1", start + 6000)).toBe(true);

    // Unrelated user from a different IP remains unaffected
    expect(isLoginTemporarilyLocked("bob", "10.0.0.2", start + 6000)).toBe(false);

    // After 60 seconds, lockout expires cleanly
    expect(isLoginTemporarilyLocked("alice", "10.0.0.1", start + 66_000)).toBe(false);
  });

  it("throttles repeated attempts against non-existent random usernames from the same IP", () => {
    const start = 2_000_000;
    for (let i = 1; i <= 9; i++) {
      const res = recordFailedLoginAttempt(`fake-${i}`, "203.0.113.5", start + i * 500);
      expect(res.locked).toBe(false);
    }

    const tenth = recordFailedLoginAttempt("fake-10", "203.0.113.5", start + 5000);
    expect(tenth.locked).toBe(true);
    expect(isLoginTemporarilyLocked("any-user", "203.0.113.5", start + 6000)).toBe(true);
  });

  it("clears failure counters upon successful login", () => {
    const start = 3_000_000;
    for (let i = 1; i <= 4; i++) {
      recordFailedLoginAttempt("charlie", "10.0.0.9", start + i * 1000);
    }
    clearLoginFailures("charlie", "10.0.0.9");
    const afterReset = recordFailedLoginAttempt("charlie", "10.0.0.9", start + 5000);
    expect(afterReset.locked).toBe(false);
  });

  it("matches usernames case-insensitively", () => {
    const start = 4_000_000;
    for (let i = 1; i <= 4; i++) {
      recordFailedLoginAttempt("UserOne", "10.0.0.3", start + i * 1000);
    }
    const fifth = recordFailedLoginAttempt("userone", "10.0.0.4", start + 5000);
    expect(fifth.locked).toBe(true);
  });
});

