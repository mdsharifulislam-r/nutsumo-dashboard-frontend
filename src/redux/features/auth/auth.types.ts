import type { UserRole, UserStatus } from "@/config";

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  profileImage?: string;
  phone?: string;
  verified?: boolean;
  /** Job title for staff accounts (e.g. "Support lead"). */
  staffTitle?: string;
}

export interface AuthState {
  user: AuthUser | null;
  token: string | null;
}

export interface LoginPayload {
  email: string;
  password?: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    user: AuthUser;
    accessToken?: string;
    token?: string;
  };
}
