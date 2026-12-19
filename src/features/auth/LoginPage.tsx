import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Form, Input, Button, Alert } from "antd";
import { useAppDispatch } from "@/redux/hooks";
import { baseApi } from "@/redux/api/baseApi";
import { useLoginMutation } from "@/redux/features/auth/authApi";
import { isDashboardRole } from "@/features/auth/roles";
import { apiErrorMessage } from "@/lib/ref";
import { toast } from "sonner";

export default function LoginPage() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const [notStaff, setNotStaff] = useState(false);

  const handleSubmit = async (values: { email: string; password?: string }) => {
    setNotStaff(false);
    try {
      const res = await login(values).unwrap();
      const role = res?.data?.user?.role || res?.data?.role;
      if (!isDashboardRole(role)) {
        // Customer or worker account: never stored, never let in.
        setNotStaff(true);
        return;
      }
      // Drop anything cached for a previous account (menus, notifications, access).
      dispatch(baseApi.util.resetApiState());
      toast.success("Signed in");
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Those credentials were not accepted"));
    }
  };

  return (
    <div className="grid min-h-screen bg-[#fbf8f7] lg:grid-cols-[1.05fr_0.95fr]">
      <section className="hidden flex-col justify-between border-r border-[#f3e4e6] bg-[#fff7f8] px-12 py-10 text-stone-900 lg:flex">
        <img src="/logo.png" alt="Nutsumo" className="h-12 w-auto object-contain" />
        <div className="max-w-md">
          <p className="text-sm font-medium text-[#FE375D]">Nutsumo staff</p>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.15] tracking-tight text-stone-900">
            The desk for jobs, escrow, and the people who do the work.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-stone-500">
            Identity checks, custom services, bookings, and payouts live here. Customers and workers use the Nutsumo app and website.
          </p>
        </div>
        <p className="text-xs text-stone-400">Ghana home services</p>
      </section>

      <section className="flex items-start justify-center px-5 py-10 sm:items-center">
        <div className="w-full max-w-sm">
          <img
            src="/logo.png"
            alt="Nutsumo"
            className="mb-8 h-12 w-auto object-contain lg:hidden"
          />
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">Nutsumo staff sign in</h2>
          <p className="mt-1 mb-6 text-sm text-stone-500">
            For Nutsumo team members. Customers and workers sign in on the app or website.
          </p>

          {notStaff && (
            <Alert
              className="mb-5"
              type="warning"
              showIcon
              title="This isn't a staff account"
              description="That account is a customer or worker account, which can't open the staff dashboard. Sign in on the Nutsumo app or website instead, or use your staff work email."
            />
          )}

          <Form form={form} layout="vertical" onFinish={handleSubmit} requiredMark={false}>
            <Form.Item
              name="email"
              label="Work email"
              rules={[
                { required: true, message: "Enter your email" },
                { type: "email", message: "That email does not look right" },
              ]}
            >
              <Input placeholder="you@nutsumo.com" size="large" />
            </Form.Item>
            <Form.Item
              name="password"
              label="Password"
              rules={[{ required: true, message: "Enter your password" }]}
            >
              <Input.Password placeholder="Password" size="large" />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" loading={isLoading} block>
              Continue
            </Button>
          </Form>
        </div>
      </section>
    </div>
  );
}
