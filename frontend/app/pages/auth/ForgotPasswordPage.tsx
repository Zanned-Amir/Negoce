import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useForgotPasswordByOtp,
  useResetPasswordByOtp,
} from "@/features/auth/hooks";
import { useAuthStore } from "@/features/auth/store";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate, useSearchParams } from "react-router";

const extractToken = (payload: unknown): string | null => {
  if (!payload || typeof payload !== "object") return null;

  const root = payload as Record<string, unknown>;
  if (typeof root.token === "string") return root.token;

  const nested = root.data;
  if (nested && typeof nested === "object") {
    const nestedToken = (nested as Record<string, unknown>).token;
    if (typeof nestedToken === "string") return nestedToken;
  }

  return null;
};

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const forcedMode = searchParams.get("forced") === "1";
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const forgotPasswordOtp = useForgotPasswordByOtp();
  const resetPasswordOtp = useResetPasswordByOtp();

  const [email, setEmail] = useState(user?.email ?? "");
  const [token, setToken] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const resolvedEmail = useMemo(() => {
    if (forcedMode && user?.email) return user.email;
    return email;
  }, [email, forcedMode, user?.email]);

  const sendOtp = () => {
    if (!resolvedEmail) return;

    forgotPasswordOtp.mutate(
      { email: resolvedEmail },
      {
        onSuccess: (response) => {
          const nextToken = extractToken(response);
          if (nextToken) {
            setToken(nextToken);
            return;
          }

          toast.error("Reset token was not returned by server.", {
            description: "Please try sending OTP again.",
          });
        },
      },
    );
  };

  const resetPassword = () => {
    if (!token || !otpCode || !newPassword) return;

    resetPasswordOtp.mutate(
      {
        token,
        otp_code: otpCode,
        new_password: newPassword,
      },
      {
        onSuccess: () => {
          if (forcedMode && user) {
            setUser({ ...user, password_reset_required: false });
            navigate("/");
            return;
          }

          navigate("/auth/login");
        },
      },
    );
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-linear-to-br from-[#e8f4f7] via-[#f5fafb] to-[#dfeef3] px-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-md border-[#cce0e6] bg-white text-[#0c2234] shadow-lg">
        <CardHeader>
          <CardTitle className="text-[#0c2234]">Reset Password (OTP)</CardTitle>
          <CardDescription>
            {forcedMode
              ? "You must reset your password before accessing the app."
              : "Send OTP to your email, then set a new password."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset_email">Email</Label>
            <Input
              id="reset_email"
              type="email"
              value={resolvedEmail}
              disabled={forcedMode}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <Button
            variant="outline"
            className="w-full"
            disabled={forgotPasswordOtp.isPending || !resolvedEmail}
            onClick={sendOtp}
          >
            {forgotPasswordOtp.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Sending OTP...
              </>
            ) : (
              "Send OTP"
            )}
          </Button>

          <div className="space-y-1.5">
            <Label htmlFor="reset_otp">OTP Code</Label>
            <Input
              id="reset_otp"
              value={otpCode}
              onChange={(event) => setOtpCode(event.target.value)}
              placeholder="6-digit OTP"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reset_new_password">New Password</Label>
            <Input
              id="reset_new_password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="New password"
            />
          </div>

          <Button
            className="w-full bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
            disabled={
              resetPasswordOtp.isPending || !token || !otpCode || !newPassword
            }
            onClick={resetPassword}
          >
            {resetPasswordOtp.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Resetting...
              </>
            ) : (
              "Reset Password"
            )}
          </Button>

          {!token && (
            <p className="text-xs text-amber-600">
              Send OTP first to initialize the password reset process.
            </p>
          )}

          {!forcedMode && (
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => navigate("/auth/login")}
            >
              Back to Login
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
