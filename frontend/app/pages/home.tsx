// app/pages/Home.tsx
import { useTranslation } from "react-i18next";
import type { Route } from "./+types/home";

export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Frontend Starter Template" },
    {
      name: "description",
      content: "Welcome to the Frontend Starter Template!",
    },
  ];
}

export default function Home() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c]">
      <h1 className="text-5xl font-extrabold tracking-tight text-white sm:text-[5rem]">
        {t("home.title")}
        <span className="text-[hsl(280,100%,70%)] mx-3">{t("home.highlight")}</span> Template
      </h1>
      <p className="mt-3 text-2xl text-white sm:mt-5 sm:text-xl">
        {t("home.subtitle")}{" "}
        <code className="rounded-md bg-white/10 p-3 font-mono text-sm text-white">
          {t("home.code")}
        </code>
      </p>
    </div>
  );
}
