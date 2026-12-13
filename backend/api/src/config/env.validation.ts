export function validateEnvironment(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const errors: string[] = [];

  const requiredKeys = [
    'DATABASE_URL',
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
  ] as const;

  for (const key of requiredKeys) {
    const value = config[key];

    if (typeof value !== 'string' || value.trim().length === 0) {
      errors.push(`${key} is required.`);
    }
  }

  const port = config.PORT;

  if (port !== undefined) {
    const parsedPort = Number(port);

    if (
      !Number.isInteger(parsedPort) ||
      parsedPort < 1 ||
      parsedPort > 65535
    ) {
      errors.push('PORT must be an integer between 1 and 65535.');
    }
  }

  const nodeEnv = config.NODE_ENV;

  if (
    nodeEnv !== undefined &&
    !['development', 'production', 'test'].includes(String(nodeEnv))
  ) {
    errors.push('NODE_ENV must be development, production or test.');
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`,
    );
  }

  return config;
}