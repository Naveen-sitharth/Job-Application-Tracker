const DEMO_USERS_KEY = "placementTrackerDemoUsers";
const DEMO_SESSION_KEY = "placementTrackerDemoSession";

function getSignedInDemoUser() {
  try {
    const session = JSON.parse(localStorage.getItem(DEMO_SESSION_KEY));
    const users = JSON.parse(localStorage.getItem(DEMO_USERS_KEY) || "[]");
    if (!session || typeof session.userId !== "string" || !Array.isArray(users)) return null;

    return users.find((user) => (
      user && user.id === session.userId && typeof user.username === "string" &&
      typeof user.usernameNormalized === "string" && typeof user.passwordSalt === "string" &&
      typeof user.passwordHash === "string"
    )) || null;
  } catch (error) {
    return null;
  }
}

export function getDashboardUser() {
  const activeUser = getSignedInDemoUser();
  if (activeUser) return activeUser;

  try {
    const users = JSON.parse(localStorage.getItem(DEMO_USERS_KEY) || "[]");
    if (Array.isArray(users)) {
      const savedUser = users.find((user) => (
        user && typeof user.id === "string" && typeof user.username === "string" &&
        typeof user.usernameNormalized === "string" && typeof user.passwordSalt === "string" &&
        typeof user.passwordHash === "string"
      ));
      if (savedUser) return savedUser;
    }
  } catch (error) {
    // A malformed account list does not prevent opening a fresh local workspace.
  }

  return { id: "placement-tracker-local-workspace", username: "Local workspace" };
}

function getApplicationsStorageKey(userId) {
  return `placementTrackerApplications:${userId}`;
}

export function loadApplicationsForUser(userId) {
  try {
    const applications = JSON.parse(localStorage.getItem(getApplicationsStorageKey(userId)) || "[]");
    if (!Array.isArray(applications)) return [];

    return applications.filter((application) => (
      application && typeof application.id === "string" &&
      typeof application.companyName === "string" && typeof application.jobRole === "string" &&
      typeof application.applicationDate === "string" && typeof application.status === "string"
    ));
  } catch (error) {
    return [];
  }
}

export function saveApplicationsForUser(userId, applications) {
  try {
    localStorage.setItem(getApplicationsStorageKey(userId), JSON.stringify(applications));
    return true;
  } catch (error) {
    return false;
  }
}
