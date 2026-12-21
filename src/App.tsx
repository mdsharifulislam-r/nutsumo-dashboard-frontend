import { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { PageLoader } from "@/components/ui/PageLoader";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

// Lazy-loaded pages
const LoginPage = lazy(() => import("@/features/auth/LoginPage"));
const OverviewPage = lazy(() => import("@/features/overview/OverviewPage"));
const UsersPage = lazy(() => import("@/features/users/UsersPage"));
const UserDetailPage = lazy(() => import("@/features/users/UserDetailPage"));
const ArtisansPage = lazy(() => import("@/features/artisans/ArtisansPage"));
const ArtisanDetailPage = lazy(() => import("@/features/artisans/ArtisanDetailPage"));
const CategoriesPage = lazy(() => import("@/features/categories/CategoriesPage"));
const CategoryDetailPage = lazy(() => import("@/features/categories/CategoryDetailPage"));
const JobsPage = lazy(() => import("@/features/jobs/JobsPage"));
const BookingsPage = lazy(() => import("@/features/bookings/BookingsPage"));
const RecurringPlansPage = lazy(() => import("@/features/recurring/RecurringPlansPage"));
const PayoutsPage = lazy(() => import("@/features/payouts/PayoutsPage"));
const OfferingsPage = lazy(() => import("@/features/offerings/OfferingsPage"));
const ReviewsPage = lazy(() => import("@/features/reviews/ReviewsPage"));
const ReferralsPage = lazy(() => import("@/features/referrals/ReferralsPage"));
const RewardsPage = lazy(() => import("@/features/rewards/RewardsPage"));
const FinancePage = lazy(() => import("@/features/finance/FinancePage"));
const SupportPage = lazy(() => import("@/features/support/SupportPage"));
const MessagesPage = lazy(() => import("@/features/messages/MessagesPage"));
const SettingsPage = lazy(() => import("@/features/settings/SettingsPage"));
const StaffPage = lazy(() => import("@/features/staff/StaffPage"));
const ContactBlocksPage = lazy(() => import("@/features/contactBlocks/ContactBlocksPage"));

export default function App() {
  return (
    <Suspense fallback={<PageLoader text="Loading Nutsumo Admin..." />}>
      <Routes>
        {/* Public Route */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected Dashboard Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="recurring" element={<RecurringPlansPage />} />
            <Route path="payouts" element={<PayoutsPage />} />
            <Route path="offerings" element={<OfferingsPage />} />
            <Route path="reviews" element={<ReviewsPage />} />
            <Route path="finance" element={<FinancePage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="support" element={<SupportPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="staff" element={<StaffPage />} />
            <Route path="contact-blocks" element={<ContactBlocksPage />} />

            {/* User Management */}
            <Route path="users" element={<UsersPage />} />
            <Route path="users/:id" element={<UserDetailPage />} />

            {/* Workers & Verification (/artisans kept for old links) */}
            <Route path="workers" element={<ArtisansPage />} />
            <Route path="workers/:id" element={<ArtisanDetailPage />} />
            <Route path="artisans" element={<ArtisansPage />} />
            <Route path="artisans/:id" element={<ArtisanDetailPage />} />
            <Route path="referrals" element={<ReferralsPage />} />
            <Route path="rewards" element={<RewardsPage />} />

            {/* Service Categories */}
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="categories/:id" element={<CategoryDetailPage />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
