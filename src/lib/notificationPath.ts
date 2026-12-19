const ID = "([a-fA-F0-9]{24})";

/**
 * Where a notification's stored `path` leads in this dashboard. Older
 * notifications in the database still use paths from the previous admin app
 * (/user/:id, /vendor/profile/:id, /admin/bookings/:id). Returns null when the
 * path has no page here: the item is then only marked as read.
 */
export function dashboardPathFor(rawPath?: string | null): string | null {
  if (!rawPath) return null;
  let path = rawPath.trim();
  try {
    if (/^https?:\/\//i.test(path)) {
      const url = new URL(path);
      path = url.pathname + url.search;
    }
  } catch {
    return null;
  }
  const [pathname, query = ""] = path.split("?");
  const clean = pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(query);
  let m: RegExpMatchArray | null;

  if ((m = clean.match(new RegExp(`^/(?:users|user)/${ID}$`)))) return `/users/${m[1]}`;
  if ((m = clean.match(new RegExp(`^/(?:artisans|workers|artisan|vendor/profile|vendors?)/${ID}$`))))
    return `/workers/${m[1]}`;
  if ((m = clean.match(new RegExp(`^/(?:admin/)?bookings?/${ID}$`)))) return `/bookings?booking=${m[1]}`;
  if (clean === "/bookings" || clean === "/booking") {
    const id = params.get("booking");
    return id ? `/bookings?booking=${encodeURIComponent(id)}` : "/bookings";
  }
  if (clean === "/payouts" || clean === "/withdrawals") return "/payouts";
  if (clean === "/inquiries" || clean === "/inquiry" || clean === "/support") return "/support";
  if (clean === "/referrals") {
    const tab = params.get("tab");
    return tab ? `/referrals?tab=${encodeURIComponent(tab)}` : "/referrals";
  }
  if (clean === "/users") return "/users";
  if (clean === "/artisans" || clean === "/workers") return "/workers";
  return null;
}
