import type { UserProfile } from "@/types/User";

export interface AuthState {
  user: UserProfile | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  isWhitelisted: boolean;
  /** True once the session has been resolved at least once on this page. */
  initialized: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthOptions {
  rememberMe: boolean;
  /** Absolute URL to return to after a successful login. */
  redirectTo?: string;
}
