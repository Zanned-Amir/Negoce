import { useEffect, useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChangePassword, useMe, useUpdateMe } from "@/features/auth/hooks";
import { useAuthStore } from "@/features/auth/store";
import { UserCircle2 } from "lucide-react";

export default function ProfilePage() {
  const meQuery = useMe({ include_roles: true });
  const updateMe = useUpdateMe();
  const changePassword = useChangePassword();
  const authUser = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const user = meQuery.data ?? authUser;
  const roleNames = (user?.roles ?? [])
    .map((role) => role?.name)
    .filter((name): name is string => Boolean(name));

  const [form, setForm] = useState({
    full_name: "",
    phone_number: "",
  });
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
  });

  useEffect(() => {
    if (!user) return;

    setForm({
      full_name: user.full_name ?? "",
      phone_number: user.phone_number ?? "",
    });
  }, [user]);

  return (
    <div className="p-4 md:p-6 space-y-4 bg-[#f4f8fb] min-h-full">
      <PageHeader
        icon={<UserCircle2 size={18} />}
        title="Profile"
        description="View and update your account profile"
      />

      <Card className="border-[#d4e4ea]">
        <CardHeader>
          <CardTitle>My Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile_full_name">Full Name</Label>
              <Input
                id="profile_full_name"
                value={form.full_name}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    full_name: event.target.value,
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile_phone_number">Phone Number</Label>
              <Input
                id="profile_phone_number"
                value={form.phone_number}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    phone_number: event.target.value,
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input value={user?.email ?? ""} disabled />
            </div>

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Input value={user?.status ?? ""} disabled />
            </div>

            <div className="space-y-1.5">
              <Label>Role</Label>
              <Input value={roleNames.join(", ") || "-"} disabled />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              className="bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
              disabled={updateMe.isPending}
              onClick={() => {
                updateMe.mutate(
                  {
                    full_name: form.full_name,
                    phone_number: form.phone_number || null,
                  },
                  {
                    onSuccess: () => {
                      if (!user) return;
                      setUser({
                        ...user,
                        full_name: form.full_name,
                        phone_number: form.phone_number || null,
                      });
                    },
                  },
                );
              }}
            >
              Save Profile
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-[#d4e4ea]">
        <CardHeader>
          <CardTitle>Reset Password</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="current_password">Current Password</Label>
              <Input
                id="current_password"
                type="password"
                value={passwordForm.current_password}
                onChange={(event) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    current_password: event.target.value,
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new_password">New Password</Label>
              <Input
                id="new_password"
                type="password"
                value={passwordForm.new_password}
                onChange={(event) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    new_password: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              variant="outline"
              disabled={
                changePassword.isPending ||
                !passwordForm.current_password ||
                !passwordForm.new_password
              }
              onClick={() => {
                changePassword.mutate(
                  {
                    ...passwordForm,
                    logout_all: false,
                  },
                  {
                    onSuccess: () => {
                      setPasswordForm({
                        current_password: "",
                        new_password: "",
                      });
                    },
                  },
                );
              }}
            >
              Reset Password
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
