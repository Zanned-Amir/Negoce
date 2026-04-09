import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { Loader2 } from "lucide-react";
import { useLogin } from "@/features/auth/hooks";
import { AUTH_ACTION } from "@/features/users/types";

const loginSchema = z.object({
  email: z.email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export function LoginBackofficeForm() {
  const navigate = useNavigate();

  const loginMutation = useLogin(({ actions, me }) => {
    if (
      actions.includes(AUTH_ACTION.reset_password) ||
      Boolean(me?.password_reset_required)
    ) {
      navigate("/auth/forgot-password?forced=1");
      return;
    }

    navigate("/");
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(data: LoginFormData) {
    loginMutation.mutate({
      email: data.email,
      password: data.password,
    });
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-linear-to-br from-[#e8f4f7] via-[#f5fafb] to-[#dfeef3] px-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm flex flex-col gap-6">
        <div className="flex flex-col items-center gap-2">
          <span className="text-5xl">⚙</span>
          <h1 className="text-2xl font-bold text-[#0f7a8a]">Backoffice</h1>
          <p className="text-sm text-slate-500">Admin access only</p>
        </div>

        <Card className="border-[#cce0e6] bg-white text-[#0c2234] shadow-lg">
          <CardHeader>
            <CardTitle className="text-[#0c2234]">Sign in</CardTitle>
            <CardDescription className="text-slate-600">
              Enter your credentials to access the admin panel
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email" className="text-[#0c2234]">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@example.com"
                  autoComplete="email"
                  className="border-[#b9d6dd] bg-white text-[#0c2234] placeholder:text-slate-400 focus-visible:ring-[#0f7a8a]/30"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-[#0c2234]">
                    Password
                  </Label>
                  <button
                    type="button"
                    onClick={() => navigate("/auth/forgot-password")}
                    className="text-xs text-slate-500 hover:text-[#0f7a8a] transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="border-[#b9d6dd] bg-white text-[#0c2234] placeholder:text-slate-400 focus-visible:ring-[#0f7a8a]/30"
                  {...register("password")}
                />
                {errors.password && (
                  <p className="text-xs text-destructive">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full mt-2 bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500">
          Forgot your password? Contact your system administrator.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <LoginBackofficeForm />;
}
