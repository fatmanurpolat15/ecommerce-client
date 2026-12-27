import { describe, expect, it } from "vitest";
import i18n from "../i18n";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  checkPasswordRules,
  fullName,
  hasErrors,
  normalizeEmail,
  validateLogin,
  validateRegister,
} from "./validators";

describe("validators", () => {
  const tTr = i18n.getFixedT("tr");
  const tEn = i18n.getFixedT("en");

  describe("constants and normalization helpers", () => {
    it("exports backend-aligned password length bounds (6–72)", () => {
      expect(MIN_PASSWORD_LENGTH).toBe(6);
      expect(MAX_PASSWORD_LENGTH).toBe(72);
    });

    it("normalizes email by trimming whitespace and lowercasing", () => {
      expect(normalizeEmail("  User.Name@Example.COM  ")).toBe("user.name@example.com");
      expect(normalizeEmail("\tADMIN@TECHCART.IO\n")).toBe("admin@techcart.io");
      expect(normalizeEmail("   ")).toBe("");
    });

    it("joins and trims firstName and lastName in fullName", () => {
      expect(fullName("  Ayşe ", " Yılmaz  ")).toBe("Ayşe Yılmaz");
      expect(fullName("Ada", "   ")).toBe("Ada");
      expect(fullName("   ", "Lovelace")).toBe("Lovelace");
    });
  });

  describe("checkPasswordRules", () => {
    it("enforces inclusive 6–72 character length bounds", () => {
      expect(checkPasswordRules("Ab1!x").length).toBe(false); // 5 chars
      expect(checkPasswordRules("Ab1!xy").length).toBe(true); // 6 chars
      expect(checkPasswordRules(`Ab1!${"a".repeat(68)}`).length).toBe(true); // 72 chars
      expect(checkPasswordRules(`Ab1!${"a".repeat(69)}`).length).toBe(false); // 73 chars
    });

    it("detects ASCII and Unicode uppercase letters, digits, and special characters", () => {
      expect(checkPasswordRules("abcdef")).toEqual({
        length: true,
        uppercase: false,
        number: false,
        special: false,
      });

      expect(checkPasswordRules("Şifre1*")).toEqual({
        length: true,
        uppercase: true,
        number: true,
        special: true,
      });

      expect(checkPasswordRules("İstanb1#")).toEqual({
        length: true,
        uppercase: true,
        number: true,
        special: true,
      });

      expect(checkPasswordRules("Abcdef 123")).toEqual({
        length: true,
        uppercase: true,
        number: true,
        special: false,
      });
    });
  });

  describe("validateRegister", () => {
    it("reports required errors for all empty or whitespace-only fields", () => {
      const errors = validateRegister("   ", "", "  ", "", tEn);

      expect(errors).toEqual({
        firstName: "First name is required",
        lastName: "Last name is required",
        email: "Email is required",
        password: "Password is required",
      });
      expect(hasErrors(errors)).toBe(true);
    });

    it("validates malformed emails", () => {
      const errors = validateRegister("Ada", "Lovelace", "not-an-email", "Valid1!", tTr);
      expect(errors).toEqual({
        email: "Geçerli bir email gir",
      });
    });

    it("validates password length (<6 and >72) and character class rules", () => {
      const shortErr = validateRegister("Ada", "Lovelace", "ada@example.com", "Ab1!", tEn);
      expect(shortErr.password).toBe("Password must be at least 6 characters");

      const longErr = validateRegister(
        "Ada",
        "Lovelace",
        "ada@example.com",
        `Ab1!${"x".repeat(69)}`,
        tEn,
      );
      expect(longErr.password).toBe("Password must be at most 72 characters");

      const longErrTr = validateRegister(
        "Ada",
        "Lovelace",
        "ada@example.com",
        `Ab1!${"x".repeat(69)}`,
        tTr,
      );
      expect(longErrTr.password).toBe("Şifre en fazla 72 karakter olmalı");

      const noUpperErr = validateRegister("Ada", "Lovelace", "ada@example.com", "abcdef1!", tEn);
      expect(noUpperErr.password).toBe("Password must contain at least one uppercase letter");

      const noNumberErr = validateRegister("Ada", "Lovelace", "ada@example.com", "Abcdef!", tEn);
      expect(noNumberErr.password).toBe("Password must contain at least one number");

      const noSpecialErr = validateRegister("Ada", "Lovelace", "ada@example.com", "Abcdef1", tEn);
      expect(noSpecialErr.password).toBe(
        "Password must contain at least one special character (like * _ #)",
      );
    });

    it("returns empty errors for valid registration payloads including 6-char, 72-char, and Unicode passwords", () => {
      const validShort = validateRegister(
        "  Ada ",
        " Lovelace ",
        "  ADA@Example.COM ",
        "Ab1!xy",
        tEn,
      );
      expect(validShort).toEqual({});
      expect(hasErrors(validShort)).toBe(false);

      const validMax = validateRegister(
        "Fatma",
        "Yılmaz",
        "fatma@example.com",
        `Ş1*${"a".repeat(69)}`,
        tTr,
      );
      expect(validMax).toEqual({});
      expect(hasErrors(validMax)).toBe(false);
    });
  });

  describe("validateLogin", () => {
    it("validates required email, invalid email format, and required password", () => {
      const emptyErrors = validateLogin("   ", "   ", tEn);
      expect(emptyErrors).toEqual({
        email: "Email is required",
        password: "Password is required",
      });
      expect(hasErrors(emptyErrors)).toBe(true);

      const invalidEmailErrors = validateLogin("bad@", "secret", tTr);
      expect(invalidEmailErrors).toEqual({
        email: "Geçerli bir email girin",
      });
      expect(hasErrors(invalidEmailErrors)).toBe(true);
    });

    it("returns no errors for valid email and non-blank password", () => {
      const errors = validateLogin("  USER@Example.com ", "any-password", tEn);
      expect(errors).toEqual({});
      expect(hasErrors(errors)).toBe(false);
    });
  });

  describe("hasErrors", () => {
    it("handles empty objects, undefined values, and generic error records", () => {
      expect(hasErrors({})).toBe(false);
      expect(hasErrors({ email: undefined, password: "" })).toBe(false);
      expect(hasErrors({ custom: "Something failed" })).toBe(true);
    });
  });
});
