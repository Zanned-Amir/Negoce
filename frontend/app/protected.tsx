import { Outlet, redirect } from "react-router";
import { useAuthStore } from "./features/auth/store";

export async function clientLoader() {
  // Give Zustand a moment to hydrate from localStorage
  await new Promise((resolve) => setTimeout(resolve, 50));

  const { is_authenticated, is_email_verified, user } = useAuthStore.getState();

  if (!is_authenticated) return redirect("/auth/login");
  if (!is_email_verified) return redirect("/auth/login");
  if (user?.password_reset_required) {
    return redirect("/auth/forgot-password?forced=1");
  }

  return null;
}

export default function ProtectedLayout() {
  return <Outlet />;
}
