frontend-starter-template/
│
├── app/
│ │
│ ├── routes.tsx # All routes defined here
│ │
│ ├── layouts/
│ │ ├── AuthLayout.tsx # Centered, no sidebar
│ │ └── AppLayout.tsx # Sidebar + topbar
│ │
│ ├── pages/
│ │ ├── auth/
│ │ │ ├── LoginPage.tsx
│ │ │ └── RegisterPage.tsx
│ │ ├── dashboard/
│ │ │ └── DashboardPage.tsx
│ │ └── NotFoundPage.tsx
│ │
│ ├── features/
│ │ ├── auth/
│ │ │ ├── api.ts # axios calls
│ │ │ ├── hooks.ts # useLogin, useRegister, useMe
│ │ │ ├── schema.ts # Zod schemas + inferred types
│ │ │ ├── types.ts # User, AuthResponse interfaces
│ │ │ └── components/
│ │ │ ├── LoginForm.tsx
│ │ │ ├── RegisterForm.tsx
│ │ │ └── index.ts
│ │ └── dashboard/
│ │ ├── api.ts
│ │ ├── hooks.ts
│ │ ├── types.ts
│ │ └── components/
│ │ ├── StatsCard.tsx
│ │ └── index.ts
│ │
│ ├── components/
│ │ ├── ui/ # Dumb primitives (CVA)
│ │ │ ├── Button.tsx
│ │ │ ├── Input.tsx
│ │ │ ├── Badge.tsx
│ │ │ ├── Card.tsx
│ │ │ ├── Modal.tsx
│ │ │ ├── Spinner.tsx
│ │ │ └── index.ts
│ │ └── common/ # App-wide shared
│ │ ├── ProtectedRoute.tsx
│ │ ├── LanguageSwitcher.tsx
│ │ ├── PageLoader.tsx
│ │ ├── ErrorFallback.tsx
│ │ └── index.ts
│ │
│ ├── store/
│ │ ├── authStore.ts # Zustand auth store
│ │ └── index.ts
│ │
│ ├── lib/
│ │ ├── axios.ts # axios instance + interceptors
│ │ ├── queryClient.ts # React Query client config
│ │ ├── i18n.ts # i18next config
│ │ ├── utils.ts # cn() helper
│ │ └── hooks/
│ │ └── useLanguage.ts # language switcher hook
│ │
│ ├── locales/
│ │ ├── en.json
│ │ ├── fr.json
│ │ └── ar.json
│ │
│ ├── types/
│ │ ├── api.ts # Generic API response types
│ │ └── index.ts
│ │
│ ├── providers.tsx # QueryClient + i18n providers
│ ├── root.tsx # HTML shell + error boundary
│ ├── app.css # Tailwind entry
│ └── env.d.ts # Vite env types
│
├── public/
│ └── favicon.ico
│
├── .env
├── .env.development
├── .env.production
├── .env.local # git-ignored
├── .gitignore
├── vite.config.ts
├── react-router.config.ts
├── tsconfig.json
└── package.json
