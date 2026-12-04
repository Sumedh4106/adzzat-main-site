import { describe, it, expect } from "vitest";
import {
  mapParsedToOnboarding,
  mapParsedToWorkAuth,
  getAutoFilledFields,
} from "./resumeAutoFill";

// ── Helpers ──

const fullParsed = {
  name: "Eshu Koli",
  email: "eshu@adzzat.com",
  phone: "+919876543210",
  cgpa: 8.5,
  college: "IIT Bombay",
  degree: "B.Tech",
  skills: ["Python", "React", "Machine Learning"],
  urls: {
    linkedin: "https://linkedin.com/in/eshukoli",
    github: "https://github.com/eshukoli",
  },
};

const emptyOnboarding = {
  firstName: "",
  lastName: "",
  designation: "",
  phoneCountryCode: "+91",
  phoneNumber: "",
  resumeFile: null,
  resumeError: null,
  linkedinUrl: "",
  noLinkedin: false,
  githubUrl: "",
};

const emptyWorkAuth = {
  dob: "",
  country: "",
  state: "",
  city: "",
  postalCode: "",
  legalAuthConfirmed: false,
  agreeToRemain: false,
  signatureName: "",
  signatureDate: "",
};

// ── mapParsedToOnboarding ──

describe("mapParsedToOnboarding", () => {
  it("fills all empty fields from full parsed data", () => {
    const result = mapParsedToOnboarding(fullParsed, emptyOnboarding);
    expect(result.firstName).toBe("Eshu");
    expect(result.lastName).toBe("Koli");
    expect(result.phoneCountryCode).toBe("+91");
    expect(result.phoneNumber).toBe("9876543210");
    expect(result.linkedinUrl).toBe("https://linkedin.com/in/eshukoli");
    expect(result.githubUrl).toBe("https://github.com/eshukoli");
  });

  it("does not overwrite existing non-empty fields", () => {
    const existing = {
      ...emptyOnboarding,
      firstName: "John",
      lastName: "Doe",
      phoneNumber: "1234567890",
    };
    const result = mapParsedToOnboarding(fullParsed, existing);
    expect(result.firstName).toBe("John");
    expect(result.lastName).toBe("Doe");
    expect(result.phoneNumber).toBe("1234567890");
    // But should still fill empty fields
    expect(result.linkedinUrl).toBe("https://linkedin.com/in/eshukoli");
    expect(result.githubUrl).toBe("https://github.com/eshukoli");
  });

  it("splits name with multiple parts correctly (first + rest as last)", () => {
    const parsed = { ...fullParsed, name: "Ravi Kumar Sharma" };
    const result = mapParsedToOnboarding(parsed, emptyOnboarding);
    expect(result.firstName).toBe("Ravi");
    expect(result.lastName).toBe("Kumar Sharma");
  });

  it("handles single-word name (first name only)", () => {
    const parsed = { ...fullParsed, name: "Ravi" };
    const result = mapParsedToOnboarding(parsed, emptyOnboarding);
    expect(result.firstName).toBe("Ravi");
    expect(result.lastName).toBe("");
  });

  it("handles phone without country code", () => {
    const parsed = { ...fullParsed, phone: "9876543210" };
    const result = mapParsedToOnboarding(parsed, emptyOnboarding);
    expect(result.phoneCountryCode).toBe("+91");
    expect(result.phoneNumber).toBe("9876543210");
  });

  it("handles phone with +1 country code", () => {
    const parsed = { ...fullParsed, phone: "+12025551234" };
    const result = mapParsedToOnboarding(parsed, emptyOnboarding);
    expect(result.phoneCountryCode).toBe("+1");
    expect(result.phoneNumber).toBe("2025551234");
  });

  it("skips invalid LinkedIn URL", () => {
    const parsed = {
      ...fullParsed,
      urls: { linkedin: "not-a-url", github: "https://github.com/eshukoli" },
    };
    const result = mapParsedToOnboarding(parsed, emptyOnboarding);
    expect(result.linkedinUrl).toBe("");
    expect(result.githubUrl).toBe("https://github.com/eshukoli");
  });

  it("skips invalid GitHub URL", () => {
    const parsed = {
      ...fullParsed,
      urls: {
        linkedin: "https://linkedin.com/in/eshukoli",
        github: "random-text",
      },
    };
    const result = mapParsedToOnboarding(parsed, emptyOnboarding);
    expect(result.linkedinUrl).toBe("https://linkedin.com/in/eshukoli");
    expect(result.githubUrl).toBe("");
  });

  it("normalizes URLs missing https:// prefix", () => {
    const parsed = {
      ...fullParsed,
      urls: {
        linkedin: "www.linkedin.com/in/eshukoli",
        github: "www.github.com/eshukoli",
      },
    };
    const result = mapParsedToOnboarding(parsed, emptyOnboarding);
    expect(result.linkedinUrl).toBe("https://www.linkedin.com/in/eshukoli");
    expect(result.githubUrl).toBe("https://www.github.com/eshukoli");
  });

  it("finds full LinkedIn URL from portfolio_* keys when primary is truncated", () => {
    const parsed = {
      ...fullParsed,
      urls: {
        linkedin: "www.linkedin.com/in/nabeel-",
        portfolio_0: "www.linkedin.com/in/nabeel-nensey-b0b350209",
      },
    };
    const result = mapParsedToOnboarding(parsed, emptyOnboarding);
    expect(result.linkedinUrl).toBe(
      "https://www.linkedin.com/in/nabeel-nensey-b0b350209"
    );
  });

  it("returns unchanged onboarding when parsed is null", () => {
    const result = mapParsedToOnboarding(null, emptyOnboarding);
    expect(result).toEqual(emptyOnboarding);
  });

  it("returns unchanged onboarding when parsed is empty object", () => {
    const result = mapParsedToOnboarding({}, emptyOnboarding);
    expect(result).toEqual(emptyOnboarding);
  });

  it("does not mutate the original onboarding object", () => {
    const original = { ...emptyOnboarding };
    const result = mapParsedToOnboarding(fullParsed, original);
    expect(original.firstName).toBe("");
    expect(result.firstName).toBe("Eshu");
  });

  it("preserves resumeFile and other non-parsed fields", () => {
    const file = new File(["pdf"], "resume.pdf", { type: "application/pdf" });
    const existing = { ...emptyOnboarding, resumeFile: file };
    const result = mapParsedToOnboarding(fullParsed, existing);
    expect(result.resumeFile).toBe(file);
  });

  it("does not fill LinkedIn when noLinkedin is true", () => {
    const existing = { ...emptyOnboarding, noLinkedin: true };
    const result = mapParsedToOnboarding(fullParsed, existing);
    expect(result.linkedinUrl).toBe("");
  });
});

// ── mapParsedToWorkAuth ──

describe("mapParsedToWorkAuth", () => {
  it("returns unchanged workAuth when parsed has no location data", () => {
    const result = mapParsedToWorkAuth(fullParsed, emptyWorkAuth);
    expect(result).toEqual(emptyWorkAuth);
  });

  it("returns unchanged workAuth when parsed is null", () => {
    const result = mapParsedToWorkAuth(null, emptyWorkAuth);
    expect(result).toEqual(emptyWorkAuth);
  });

  it("does not mutate the original workAuth object", () => {
    const original = { ...emptyWorkAuth };
    mapParsedToWorkAuth(fullParsed, original);
    expect(original).toEqual(emptyWorkAuth);
  });
});

// ── getAutoFilledFields ──

describe("getAutoFilledFields", () => {
  it("returns set of field names that were auto-filled", () => {
    const fields = getAutoFilledFields(fullParsed, emptyOnboarding);
    expect(fields.has("firstName")).toBe(true);
    expect(fields.has("lastName")).toBe(true);
    expect(fields.has("phoneNumber")).toBe(true);
    expect(fields.has("linkedinUrl")).toBe(true);
    expect(fields.has("githubUrl")).toBe(true);
  });

  it("does not include fields that were already filled", () => {
    const existing = {
      ...emptyOnboarding,
      firstName: "John",
      phoneNumber: "1234567890",
    };
    const fields = getAutoFilledFields(fullParsed, existing);
    expect(fields.has("firstName")).toBe(false);
    expect(fields.has("phoneNumber")).toBe(false);
    // But these were empty, so should be included
    expect(fields.has("lastName")).toBe(true);
    expect(fields.has("linkedinUrl")).toBe(true);
  });

  it("does not include fields when parsed data is missing", () => {
    const parsed = { name: "Eshu Koli" }; // only name, no phone/urls
    const fields = getAutoFilledFields(parsed, emptyOnboarding);
    expect(fields.has("firstName")).toBe(true);
    expect(fields.has("lastName")).toBe(true);
    expect(fields.has("phoneNumber")).toBe(false);
    expect(fields.has("linkedinUrl")).toBe(false);
    expect(fields.has("githubUrl")).toBe(false);
  });

  it("returns empty set when parsed is null", () => {
    const fields = getAutoFilledFields(null, emptyOnboarding);
    expect(fields.size).toBe(0);
  });

  it("does not include linkedinUrl when noLinkedin is true", () => {
    const existing = { ...emptyOnboarding, noLinkedin: true };
    const fields = getAutoFilledFields(fullParsed, existing);
    expect(fields.has("linkedinUrl")).toBe(false);
  });
});
