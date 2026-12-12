import { AccountStatus } from './documents';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  phoneNumber?: string;
  status?: AccountStatus;
  emailVerified?: boolean;
  createdAt: string;
  provider?: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError?: string | null;
}
