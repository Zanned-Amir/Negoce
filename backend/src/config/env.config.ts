import * as Joi from 'joi';

export const validationSchema = Joi.object({
  // Application configuration
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'pre-production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  VERSION: Joi.string().default('1.0'),
  APP_NAME: Joi.string().default('Taleb.tn Backend'),
  FRONTEND_URL: Joi.string().default('http://localhost:3000'),
  PAYMENT_FAIL_URL: Joi.string().optional(),
  PAYMENT_SUCCESS_URL: Joi.string().optional(),
  // S3 configuration
  S3_PROVIDER: Joi.string().valid('s3', 'minio').default('s3'),
  S3_ENDPOINT: Joi.string().required(),
  S3_BUCKET: Joi.string().required(),
  S3_REGION: Joi.string().required(),
  S3_ACCESS_KEY_ID: Joi.string().required(),
  S3_SECRET_ACCESS_KEY: Joi.string().required(),

  // Database configuration
  DATABASE_HOST: Joi.string().required(),
  DATABASE_PORT: Joi.number().default(5432),
  DATABASE_NAME: Joi.string().required(),
  DATABASE_USER: Joi.string().required(),
  DATABASE_PASSWORD: Joi.string().required(),

  // Cache configuration (Redis)
  REDIS_PORT: Joi.number().default(6379),
  REDIS_HOST: Joi.string().required(),
  REDIS_PASSWORD: Joi.string().optional(),
  REDIS_DB: Joi.number().default(0),

  // BullMQ configuration (Redis for Queues)
  BULLMQ_REDIS_PORT: Joi.number().default(6379),
  BULLMQ_REDIS_HOST: Joi.string().required(),
  BULLMQ_REDIS_PASSWORD: Joi.string().optional(),
  BULLMQ_REDIS_DB: Joi.number().default(1),

  // JWT configuration
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRES_IN: Joi.string().default('10m'),

  JWT_REFRESH_SECRET: Joi.string().required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  // Email configuration for production
  EMAIL_HOST: Joi.string().required(),
  EMAIL_PORT: Joi.number().required(),
  EMAIL_USER: Joi.string().required(),
  EMAIL_PASSWORD: Joi.string().required(),
  EMAIL_FROM: Joi.string().required(),
  IS_EMAIL_SECURE: Joi.boolean().default(false),

  // Email configuration for testing
  EMAIL_HOST_TEST: Joi.string().optional(),
  EMAIL_PORT_TEST: Joi.number().optional(),
  EMAIL_USER_TEST: Joi.string().optional(),
  EMAIL_PASSWORD_TEST: Joi.string().optional(),
  EMAIL_FROM_TEST: Joi.string().optional(),
  IS_EMAIL_SECURE_TEST: Joi.boolean().default(false),

  EMAIL_AUTH_ENABLED: Joi.boolean().default(true),
  ENABLE_EMAIL_SERVICE: Joi.boolean().default(false),
  ENABLE_DOCUMENTATION: Joi.boolean().default(false),

  // Password policy configuration
  PASSWORD_MIN_LENGTH: Joi.number().default(8),
  PASSWORD_REQUIRE_UPPERCASE: Joi.boolean().default(true),
  PASSWORD_REQUIRE_LOWERCASE: Joi.boolean().default(true),
  PASSWORD_REQUIRE_NUMBERS: Joi.boolean().default(true),
  PASSWORD_REQUIRE_SPECIAL_CHARS: Joi.boolean().default(false),

  // Google OAuth configuration
  GOOGLE_ENABLED: Joi.boolean().default(false),
  GOOGLE_CLIENT_ID: Joi.string().when('GOOGLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  GOOGLE_CLIENT_SECRET: Joi.string().when('GOOGLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  GOOGLE_CALLBACK_URL: Joi.string().when('GOOGLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // Facebook OAuth configuration
  FACEBOOK_ENABLED: Joi.boolean().default(false),
  FACEBOOK_APP_ID: Joi.string().when('FACEBOOK_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  FACEBOOK_APP_SECRET: Joi.string().when('FACEBOOK_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  FACEBOOK_CALLBACK_URL: Joi.string().when('FACEBOOK_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // GitHub OAuth configuration
  GITHUB_ENABLED: Joi.boolean().default(false),
  GITHUB_CLIENT_ID: Joi.string().when('GITHUB_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  GITHUB_CLIENT_SECRET: Joi.string().when('GITHUB_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  GITHUB_CALLBACK_URL: Joi.string().when('GITHUB_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // Apple OAuth configuration
  APPLE_ENABLED: Joi.boolean().default(false),
  APPLE_CLIENT_ID: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  APPLE_TEAM_ID: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  APPLE_KEY_ID: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  APPLE_PRIVATE_KEY: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  APPLE_CALLBACK_URL: Joi.string().when('APPLE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  // Payment configuration
  STRIPE_ENABLED: Joi.boolean().default(false),
  STRIPE_WEBHOOK_SECRET: Joi.string().when('STRIPE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  STRIPE_SECRET_KEY: Joi.string().when('STRIPE_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),

  FLOUCI_ENABLED: Joi.boolean().default(false),
  FLOUCI_API_KEY: Joi.string().when('FLOUCI_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  FLOUCI_SECRET_KEY: Joi.string().when('FLOUCI_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
  FLOUCI_API_URL: Joi.string().when('FLOUCI_ENABLED', {
    is: true,
    then: Joi.required(),
    otherwise: Joi.allow('').optional(),
  }),
});
