import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

/**
 * Cache for API keys to avoid repeated Secrets Manager calls
 */
let apiKeysCache: { OPENAI_API_KEY?: string; WEATHERAPI_KEY?: string } | null = null;

/**
 * Fetch API keys from Secrets Manager
 */
export async function getAPIKeys(): Promise<{
  OPENAI_API_KEY: string;
  WEATHERAPI_KEY: string;
}> {
  // Return cached keys if available
  if (apiKeysCache) {
    return {
      OPENAI_API_KEY: apiKeysCache.OPENAI_API_KEY || '',
      WEATHERAPI_KEY: apiKeysCache.WEATHERAPI_KEY || '',
    };
  }

  const secretName = 'flightseer/api-keys';
  const region = process.env.AWS_REGION || 'us-west-2';

  const client = new SecretsManagerClient({ region });

  try {
    const response = await client.send(
      new GetSecretValueCommand({
        SecretId: secretName,
      })
    );

    if (response.SecretString) {
      const keys = JSON.parse(response.SecretString);
      apiKeysCache = {
        OPENAI_API_KEY: keys.OPENAI_API_KEY || '',
        WEATHERAPI_KEY: keys.WEATHERAPI_KEY || '',
      };
      console.log('Fetched API keys from Secrets Manager:', {
        hasWeatherAPI: !!apiKeysCache.WEATHERAPI_KEY,
        hasOpenAI: !!apiKeysCache.OPENAI_API_KEY,
      });
      return apiKeysCache as { OPENAI_API_KEY: string; WEATHERAPI_KEY: string };
    }

    throw new Error('Secret string not found');
  } catch (error) {
    console.error('Error fetching API keys from Secrets Manager:', error);
    // Fallback to environment variables for local development
    return {
      OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
      WEATHERAPI_KEY: process.env.WEATHERAPI_KEY || '',
    };
  }
}

/**
 * Get a specific API key
 */
export async function getAPIKey(keyName: 'OPENAI_API_KEY' | 'WEATHERAPI_KEY'): Promise<string> {
  const keys = await getAPIKeys();
  return keys[keyName];
}

