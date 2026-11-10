/** Conventional Commits for Wayfar — see docs/GIT.md */
module.exports = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [2, "always", [
      "auth", "profile", "visa", "trips", "itinerary", "documents", "sharing", "expenses", "notifications",
      "cookies", "landing", "legal", "ui", "shell", "tokens", "api", "db", "core", "data", "design",
      "deps", "ci", "repo", "plan",
    ]],
    "scope-empty": [1, "never"],
    "subject-case": [2, "always", "lower-case"],
    "header-max-length": [2, "always", 72],
  },
};
