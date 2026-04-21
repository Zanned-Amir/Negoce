import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";

export default [
  route("auth/login", "pages/auth/LoginPage.tsx"),
  route("auth/forgot-password", "pages/auth/ForgotPasswordPage.tsx"),
  layout("./protected.tsx", [
    layout("layouts/DashboardLayout.tsx", [
      index("pages/DashbaordPage.tsx"),
      route("users", "pages/users/UsersPage.tsx"),
      route("profile", "pages/profile/ProfilePage.tsx"),
      route("invoice", "pages/invoice/InvoicePage.tsx"),
      route("invoice/create", "pages/invoice/invoiceCreatePage.tsx"),
      route("invoice/:id", "pages/invoice/invoiceDetailsPage.tsx"),
      route("config", "pages/config/ConfigPage.tsx"),
    ]),
  ]),
  route("*", "pages/NotFoundPage.tsx"),
] satisfies RouteConfig;
