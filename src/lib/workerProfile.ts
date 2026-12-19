import type { ApiUser } from "@/redux/features/users/users.types";

/**
 * Worker details (business name, trade, bio, experience, availability) live on
 * the separate ArtisanProfile document, which the API populates as
 * `user.artisanProfile`. Older accounts may still carry them on the user.
 * This returns the user with profile values filled in where the user has none.
 */
export function withWorkerProfile<T extends ApiUser | null | undefined>(user: T): T {
  if (!user) return user;
  const profile = user.artisanProfile;
  if (!profile || typeof profile !== "object") return user;
  return {
    ...user,
    businessName: user.businessName || profile.businessName,
    trade: user.trade || profile.trade,
    bio: user.bio || profile.bio,
    location: user.location || profile.location,
    experienceYears: user.experienceYears ?? profile.experienceYears,
    availabilityStatus: user.availabilityStatus || profile.availabilityStatus,
  };
}

export const WORKER_ROLE = "ARTISAN";

/** UI label for a backend role value. The backend keeps "ARTISAN"; people see "Worker". */
export function roleLabel(role?: string | null) {
  switch (role) {
    case "ARTISAN":
      return "Worker";
    case "USER":
      return "Customer";
    case "ADMIN":
      return "Admin";
    case "SUPER_ADMIN":
      return "Super admin";
    default:
      return role || "—";
  }
}
