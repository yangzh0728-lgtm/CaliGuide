import { describe, expect, it } from "bun:test";
import {
  buildOAuthRedirectUrl,
  buildPasswordResetRedirectUrl,
  formatSupabaseAuthError,
  hasCompleteCaliGuideProfile,
  mapSupabaseUser,
  requiresEmailConfirmationAfterSignUp,
} from "./supabaseAuth";

describe("supabaseAuth", () => {
  it("maps a Supabase user, profile row, and saved item ids into AuthUser", () => {
    const user = mapSupabaseUser({
      user: {
        id: "user-1",
        email: "maya@example.com",
        created_at: "2026-07-03T10:00:00.000Z",
        user_metadata: {},
      },
      profile: {
        id: "user-1",
        name: "Maya Chen",
        avatar_url: "https://example.com/avatar.png",
        member_since: "2026-07-03T10:00:00.000Z",
        date_of_birth: "1993-04-12",
        sex: "female",
        country_nationality: "China",
        nationalities: ["China", "Canada"],
        current_location: "San Jose, CA",
        arrival_status: "arrived",
        forum_translation_language: "zh-TW",
      },
      savedGuideIds: ["guide-1"],
      savedPostIds: ["post-1"],
    });

    expect(user).toEqual({
      id: "user-1",
      showAdminLink: false,
      name: "Maya Chen",
      email: "maya@example.com",
      avatarUrl: "https://example.com/avatar.png",
      memberSince: "July 2026",
      dateOfBirth: "1993-04-12",
      sex: "female",
      sexProvided: true,
      profileReminderDismissed: false,
      arrivalSuggestionDismissed: false,
      profileReminderAfter: 0,
      nationalities: ["China", "Canada"],
      countryNationality: "China, Canada",
      currentLocation: "San Jose, CA",
      arrivalStatus: "arrived",
      arrivalStatusProvided: true,
      forumTranslationLanguage: "zh-TW",
      savedGuideIds: ["guide-1"],
      savedPostIds: ["post-1"],
    });
  });

  it("falls back to user metadata and generated avatar when profile is missing", () => {
    const user = mapSupabaseUser({
      user: {
        id: "user-2",
        email: "no-profile@example.com",
        created_at: "2026-07-03T10:00:00.000Z",
        user_metadata: {
          name: "No Profile",
          date_of_birth: "1990-01-01",
          sex: "male",
          country_nationality: "Mexico",
          nationalities: ["Mexico", "Spain"],
          current_location: "Los Angeles, CA",
          arrival_status: "planning",
        },
      },
      profile: null,
      savedGuideIds: [],
      savedPostIds: [],
    });

    expect(user.name).toBe("No Profile");
    expect(user.dateOfBirth).toBe("1990-01-01");
    expect(user.sex).toBe("male");
    expect(user.nationalities).toEqual(["Mexico", "Spain"]);
    expect(user.countryNationality).toBe("Mexico, Spain");
    expect(user.currentLocation).toBe("Los Angeles, CA");
    expect(user.arrivalStatus).toBe("planning");
    expect(user.forumTranslationLanguage).toBe("en");
    expect(user.avatarUrl).toStartWith("data:image/svg+xml");
  });

  it("remembers arrival-card dismissal separately from profile reminders", () => {
    const user = mapSupabaseUser({
      user: {
        id: "user-dismissed",
        user_metadata: { arrival_suggestion_dismissed: true },
      },
      profile: null,
      savedGuideIds: [],
      savedPostIds: [],
    });
    expect(user.arrivalSuggestionDismissed).toBe(true);
    expect(user.profileReminderDismissed).toBe(false);
  });

  it("normalizes Supabase credential errors for the current UI", () => {
    expect(formatSupabaseAuthError({ message: "Invalid login credentials" })).toBe(
      "Email or password is incorrect",
    );
    expect(formatSupabaseAuthError({ message: "User already registered" })).toBe(
      "An account with this email already exists",
    );
    expect(formatSupabaseAuthError({ message: "Database error saving new user" })).toBe(
      "Account setup is not ready. Run the latest Supabase profile SQL, then try again.",
    );
  });

  it("builds a stable password reset redirect URL for the current app origin", () => {
    expect(buildPasswordResetRedirectUrl("http://localhost:3000/profile?tab=settings")).toBe(
      "http://localhost:3000/?password-recovery=1",
    );
  });

  it("builds a stable OAuth redirect URL for the current app origin", () => {
    expect(buildOAuthRedirectUrl("https://www.caliguide.org/forum?post=1")).toBe(
      "https://www.caliguide.org",
    );
  });

  it("detects when CaliGuide profile fields are complete", () => {
    expect(
      hasCompleteCaliGuideProfile({
        id: "user-1",
        name: "Maya Chen",
        email: "maya@example.com",
        avatarUrl: "data:image/svg+xml",
        memberSince: "July 2026",
        dateOfBirth: "1993-04-12",
        sex: "female",
        nationalities: ["China", "Canada"],
        countryNationality: "China, Canada",
        currentLocation: "San Jose, CA",
        arrivalStatus: "arrived",
        forumTranslationLanguage: "es",
        savedGuideIds: [],
        savedPostIds: [],
      }),
    ).toBe(true);

    expect(
      hasCompleteCaliGuideProfile({
        id: "user-1",
        name: "Google User",
        email: "google@example.com",
        avatarUrl: "https://example.com/avatar.png",
        memberSince: "July 2026",
        dateOfBirth: null,
        sex: "prefer_not_to_say",
        nationalities: [],
        countryNationality: "",
        currentLocation: "",
        arrivalStatus: "planning",
        forumTranslationLanguage: "en",
        savedGuideIds: [],
        savedPostIds: [],
      }),
    ).toBe(false);
  });

  it("detects when sign up requires email confirmation before profile writes", () => {
    expect(requiresEmailConfirmationAfterSignUp({ session: null })).toBe(true);
    expect(requiresEmailConfirmationAfterSignUp({ session: { access_token: "token" } })).toBe(false);
  });
});
