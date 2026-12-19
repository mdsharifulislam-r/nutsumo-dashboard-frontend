import { baseApi } from "../../api/baseApi";

/** Dashboard sections a limited staff member can be given (keys match the backend). */
export type StaffSection =
  | "jobs"
  | "bookings"
  | "payouts"
  | "finance"
  | "support"
  | "people"
  | "growth"
  | "catalog"
  | "settings";

export interface StaffSectionOption {
  key: StaffSection;
  label: string;
}

export interface MyAccess {
  fullAccess: boolean;
  permissions: StaffSection[];
  sections: StaffSectionOption[];
}

export interface StaffMember {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  image?: string;
  role: "ADMIN" | "SUPER_ADMIN";
  status: "active" | "blocked" | "pending" | "rejected";
  staffTitle?: string;
  staffPermissions?: StaffSection[];
  fullAccess: boolean;
  permissions: StaffSection[];
  createdAt: string;
}

export interface CreateStaffBody {
  name: string;
  email: string;
  password: string;
  phone?: string;
  staffTitle?: string;
  permissions: StaffSection[];
}

export interface UpdateStaffBody {
  name?: string;
  phone?: string;
  staffTitle?: string;
  permissions?: StaffSection[];
  status?: "active" | "blocked";
  password?: string;
}

interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const staffApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyAccess: builder.query<Envelope<MyAccess>, void>({
      query: () => ({ url: "/staff/me" }),
      providesTags: [{ type: "Staff", id: "ME" }],
    }),
    getStaff: builder.query<Envelope<{ staff: StaffMember[]; sections: StaffSectionOption[] }>, void>({
      query: () => ({ url: "/staff" }),
      providesTags: [{ type: "Staff", id: "LIST" }],
    }),
    createStaff: builder.mutation<Envelope<StaffMember>, CreateStaffBody>({
      query: (body) => ({ url: "/staff", method: "POST", body }),
      invalidatesTags: [{ type: "Staff", id: "LIST" }],
    }),
    updateStaff: builder.mutation<Envelope<StaffMember>, { id: string } & UpdateStaffBody>({
      query: ({ id, ...body }) => ({ url: `/staff/${id}`, method: "PATCH", body }),
      invalidatesTags: [
        { type: "Staff", id: "LIST" },
        { type: "Staff", id: "ME" },
      ],
    }),
    removeStaff: builder.mutation<Envelope<{ removed: boolean }>, string>({
      query: (id) => ({ url: `/staff/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Staff", id: "LIST" }],
    }),
  }),
});

export const {
  useGetMyAccessQuery,
  useGetStaffQuery,
  useCreateStaffMutation,
  useUpdateStaffMutation,
  useRemoveStaffMutation,
} = staffApi;
