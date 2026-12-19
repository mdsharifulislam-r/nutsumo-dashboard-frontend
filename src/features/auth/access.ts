import { useCallback, useMemo } from "react";
import { useAppSelector } from "@/redux/hooks";
import { selectCurrentToken } from "@/redux/features/auth/authSlice";
import { useGetMyAccessQuery, type StaffSection } from "@/redux/features/staff/staffApi";
import { navItemForPath, type NavItem } from "@/components/layout/navConfig";

function errorStatus(error: unknown) {
  return error && typeof error === "object" && "status" in error
    ? (error as { status: unknown }).status
    : undefined;
}

/**
 * What the signed-in staff member may open, from GET /staff/me.
 *
 * While that is loading, or if it fails for any reason other than 403, nothing
 * is hidden: the backend still enforces permissions on every admin API call,
 * so a hiccup here must not lock a member out of the dashboard.
 */
export function useStaffAccess() {
  const token = useAppSelector(selectCurrentToken);
  const { data, error, isLoading } = useGetMyAccessQuery(undefined, {
    skip: !token,
    refetchOnMountOrArgChange: 300,
  });

  const access = data?.data;
  const forbidden = errorStatus(error) === 403;
  // Known = we have an answer we can trust to hide things.
  const known = Boolean(access) || forbidden;
  const fullAccess = !known || Boolean(access?.fullAccess);
  const permissions = useMemo(() => (access?.permissions ?? []) as StaffSection[], [access?.permissions]);

  const canSection = useCallback(
    (section?: StaffSection | "full") => {
      if (!section) return true;
      if (fullAccess) return true;
      if (section === "full") return false;
      return permissions.includes(section);
    },
    [fullAccess, permissions],
  );

  const canSeeItem = useCallback((item: NavItem) => canSection(item.section), [canSection]);

  /** Whether the page at this URL may be shown. Unknown URLs are allowed (the router handles them). */
  const canOpenPath = useCallback(
    (pathname: string) => {
      const item = navItemForPath(pathname);
      return item ? canSection(item.section) : true;
    },
    [canSection],
  );

  return {
    loading: isLoading,
    known,
    fullAccess,
    permissions,
    sections: access?.sections ?? [],
    canSection,
    canSeeItem,
    canOpenPath,
  };
}
