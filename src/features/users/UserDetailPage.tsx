import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  Button,
  Avatar,
  Tag,
  Descriptions,
  Spin,
  Card,
  Popconfirm,
  Badge,
} from "antd";
import {
  ArrowLeftOutlined,
  MessageOutlined,
  StopOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  MailOutlined,
  PhoneOutlined,
  CalendarOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { GlassCard } from "@/components/ui/GlassCard";
import { useStaffAccess } from "@/features/auth/access";
import { StatusTag } from "@/components/ui/StatusTag";
import { UserStatusModal } from "./components/UserStatusModal";
import {
  useGetUserByIdQuery,
  useChangeUserStatusMutation,
  useDeleteUserMutation,
} from "@/redux/features/users/usersApi";
import { formatDate, formatDateTime, getInitials } from "@/lib/utils";
import { toast } from "sonner";
import { getImageUrl } from "@/lib/getImageUrl";
import { apiErrorMessage } from "@/lib/ref";
import { roleLabel, withWorkerProfile } from "@/lib/workerProfile";

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { canSection } = useStaffAccess();

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  // currentData: never show the previous person while another id is loading.
  const {
    currentData: userRes,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetUserByIdQuery(id || "", {
    skip: !id,
  });

  const [changeStatus, { isLoading: isChangingStatus }] =
    useChangeUserStatusMutation();
  const [deleteUser, { isLoading: isDeleting }] = useDeleteUserMutation();

  const user = withWorkerProfile(userRes?.data);
  const errorStatus =
    error && typeof error === "object" && "status" in error ? error.status : undefined;

  if (isLoading || (isFetching && !user)) {
    return (
      <div className="py-20 text-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!user && errorStatus === 403) {
    return (
      <GlassCard className="p-8 text-center">
        <h3 className="text-lg font-bold text-slate-800">No access to this person</h3>
        <p className="text-slate-500 text-sm mt-1">
          {apiErrorMessage(error, "Your staff account can't open people records.")}
        </p>
      </GlassCard>
    );
  }

  if (!user && error && errorStatus !== 404 && errorStatus !== 400) {
    return (
      <GlassCard className="p-8 text-center">
        <h3 className="text-lg font-bold text-slate-800">Couldn't load this person</h3>
        <p className="text-slate-500 text-sm mt-1">
          {apiErrorMessage(error, "Something went wrong. Try again.")}
        </p>
        <Button type="primary" onClick={() => refetch()} className="mt-4 bg-[#FE375D] border-none">
          Try again
        </Button>
      </GlassCard>
    );
  }

  if (!user) {
    return (
      <GlassCard className="p-8 text-center">
        <h3 className="text-lg font-bold text-slate-800">Person not found</h3>
        <p className="text-slate-500 text-sm mt-1">
          The requested user record could not be found or has been deleted.
        </p>
        <Button
          type="primary"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/users")}
          className="mt-4 bg-[#FE375D] border-none"
        >
          Back to People
        </Button>
      </GlassCard>
    );
  }

  const handleToggleStatus = async () => {
    if (user.status === "active") {
      setStatusModalOpen(true);
      return;
    }
    try {
      await changeStatus({ id: user._id, status: "active" }).unwrap();
      toast.success("User activated successfully");
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to update status");
    }
  };

  const handleDelete = async () => {
    try {
      await deleteUser(user._id).unwrap();
      toast.success("User deleted successfully");
      navigate("/users");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to delete user");
    }
  };

  const isArtisan = user.role === "ARTISAN";
  // Workers who switched to the customer side still have a worker profile.
  const hasWorkerProfile = isArtisan || Boolean(user.artisanProfile);

  return (
    <div className="space-y-6">
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between">
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(-1)}
          className="rounded-xl"
        >
          Back
        </Button>

        <div className="flex items-center gap-2">
          {/* Staff accounts can't be messaged from the support inbox. */}
          {canSection("support") && (user.role === "USER" || user.role === "ARTISAN") && (
            <Button
              icon={<MessageOutlined />}
              onClick={() => navigate(`/messages?user=${user._id}`)}
              className="rounded-xl"
            >
              Message
            </Button>
          )}
          {hasWorkerProfile && (
            <Button
              type="primary"
              icon={<SafetyCertificateOutlined />}
              onClick={() => navigate(`/workers/${user._id}`)}
              className="bg-emerald-600 hover:bg-emerald-700 border-none font-semibold rounded-xl"
            >
              Open worker page
            </Button>
          )}

          <Button
            onClick={() => setStatusModalOpen(true)}
            className="rounded-xl font-medium"
          >
            Change Status
          </Button>

          <Button
            danger={user.status === "active"}
            type={user.status === "active" ? "default" : "primary"}
            icon={
              user.status === "active" ? (
                <StopOutlined />
              ) : (
                <CheckCircleOutlined />
              )
            }
            onClick={handleToggleStatus}
            loading={isChangingStatus}
            className="rounded-xl font-medium"
          >
            {user.status === "active" ? "Block Account" : "Activate Account"}
          </Button>

          <Popconfirm
            title="Delete this user permanently?"
            description="All profile records and associated sessions will be wiped."
            onConfirm={handleDelete}
            okText="Delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Button
              danger
              icon={<DeleteOutlined />}
              loading={isDeleting}
              className="rounded-xl"
            />
          </Popconfirm>
        </div>
      </div>

      {/* User Header Profile Card */}
      <GlassCard className="p-6 md:p-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <Avatar
              size={80}
              src={getImageUrl(user?.image)}
              className="bg-linear-to-tr from-[#FE375D] to-[#e0284e] text-white text-2xl font-bold shadow-md"
            >
              {getInitials(user.name)}
            </Avatar>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                  {user.name}
                </h1>
                <Tag
                  color={
                    user.role === "ARTISAN"
                      ? "magenta"
                      : user.role === "ADMIN"
                        ? "purple"
                        : "blue"
                  }
                  className="font-bold uppercase text-xs"
                >
                  {roleLabel(user.role)}
                </Tag>
                <StatusTag status={user.status} type="user" />
              </div>

              <p className="text-sm text-slate-500 mt-1 flex items-center gap-2">
                <MailOutlined /> {user.email}
              </p>

              {user.phone && (
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                  <PhoneOutlined /> {user.phone}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col md:items-end text-xs text-slate-500 border-t md:border-t-0 pt-4 md:pt-0 w-full md:w-auto">
            <span>Joined on {formatDate(user.createdAt)}</span>
            <span>Last updated {formatDateTime(user.updatedAt)}</span>
          </div>
        </div>

        {user.rejectionReason && (
          <div className="mt-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            <span className="font-bold">Administrative Note / Reason: </span>
            {user.rejectionReason}
          </div>
        )}
      </GlassCard>

      {/* Two Column Details View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* General Information */}
          <GlassCard className="p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
              <UserOutlined className="text-[#FE375D]" /> General Information
            </h3>

            <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
              <Descriptions.Item label="Full Name">
                {user.name}
              </Descriptions.Item>
              <Descriptions.Item label="Email">{user.email}</Descriptions.Item>
              <Descriptions.Item label="Phone Number">
                {user.phone || "Not provided"}
              </Descriptions.Item>
              <Descriptions.Item label="Location">
                {user.location || "Ghana"}
              </Descriptions.Item>
              <Descriptions.Item label="Role">{roleLabel(user.role)}</Descriptions.Item>
              <Descriptions.Item label="Email Verified">
                {user.verified ? (
                  <Tag color="success">Verified</Tag>
                ) : (
                  <Tag color="default">Unverified</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Account Status">
                <StatusTag status={user.status} type="user" />
              </Descriptions.Item>
              <Descriptions.Item label="User ID">
                <span className="font-mono text-xs text-slate-500">
                  {user._id}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Referral Code">
                {user.referralCode ? (
                  <span className="font-mono text-xs">{user.referralCode}</span>
                ) : (
                  <span className="text-slate-400">Not generated yet</span>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Referred By">
                {user.referredBy && typeof user.referredBy === "object" ? (
                  <Link to={`/users/${user.referredBy._id}`} className="text-[#FE375D] hover:underline">
                    {user.referredBy.name || user.referredBy.email}
                  </Link>
                ) : (
                  <span className="text-slate-400">Joined directly</span>
                )}
              </Descriptions.Item>
            </Descriptions>
          </GlassCard>

          {/* Worker Profile Details */}
          {hasWorkerProfile && (
            <GlassCard className="p-6">
              <h3 className="text-base font-bold text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
                <ToolOutlined className="text-[#FE375D]" /> Worker profile
              </h3>

              <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
                <Descriptions.Item label="Business Name">
                  {user.businessName || user.name}
                </Descriptions.Item>
                <Descriptions.Item label="Trade / Specialty">
                  <span className="font-semibold text-slate-800">
                    {user.trade || "Tradesperson"}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label="Experience">
                  {user.experienceYears ? `${user.experienceYears} Years` : "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Availability">
                  <StatusTag
                    status={user.availabilityStatus}
                    type="availability"
                  />
                </Descriptions.Item>
                <Descriptions.Item label="Identity Status" span={2}>
                  <StatusTag status={user.identityStatus} type="identity" />
                  {user.identityRejectionReason && (
                    <span className="text-xs text-rose-600 block mt-1">
                      Note: {user.identityRejectionReason}
                    </span>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="Professional Bio" span={2}>
                  <p className="text-slate-600 text-xs whitespace-pre-line leading-relaxed">
                    {user.bio || "No professional biography provided yet."}
                  </p>
                </Descriptions.Item>
              </Descriptions>
            </GlassCard>
          )}
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <GlassCard className="p-6">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Account Metadata
            </h3>
            <div className="space-y-2.5 text-xs text-slate-600">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-400">Created At</span>
                <span>{formatDateTime(user.createdAt)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-400">Last Modified</span>
                <span>{formatDateTime(user.updatedAt)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Database ID</span>
                <span className="font-mono text-[11px] truncate max-w-[120px]">
                  {user._id}
                </span>
              </div>
            </div>
          </GlassCard>

          {hasWorkerProfile && (
            <GlassCard className="p-6 bg-gradient-to-br from-rose-50/50 to-white border-rose-100">
              <div className="flex items-center gap-3 mb-3">
                <SafetyCertificateOutlined className="text-2xl text-[#FE375D]" />
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Identity Verification
                  </h4>
                  <p className="text-xs text-slate-500">
                    Review official National ID & live selfie
                  </p>
                </div>
              </div>
              <Button
                type="primary"
                block
                onClick={() => navigate(`/workers/${user._id}`)}
                className="bg-[#FE375D] hover:bg-[#e0284e] border-none font-semibold rounded-xl text-xs"
              >
                Inspect Verification Documents
              </Button>
            </GlassCard>
          )}
        </div>
      </div>

      <UserStatusModal
        open={statusModalOpen}
        user={user}
        onClose={() => setStatusModalOpen(false)}
      />
    </div>
  );
}
