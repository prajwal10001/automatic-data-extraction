/**
 * Azure Configuration
 * Environment variables for Azure Form Recognizer and Azure OpenAI services
 */

// Azure Form Recognizer Configuration
export const AZURE_FORM_RECOGNIZER_CONFIG = {
  endpoint: import.meta.env.VITE_AZURE_FORM_RECOGNIZER_ENDPOINT || '',
  apiKey: import.meta.env.VITE_AZURE_FORM_RECOGNIZER_KEY || '',
};

// Azure OpenAI Configuration
export const AZURE_OPENAI_CONFIG = {
  endpoint: import.meta.env.VITE_AZURE_OPENAI_ENDPOINT || '',
  apiKey: import.meta.env.VITE_AZURE_OPENAI_API_KEY || '',
  apiVersion: import.meta.env.VITE_AZURE_OPENAI_API_VERSION || '2025-01-01-preview',
  deployment: import.meta.env.VITE_AZURE_OPENAI_DEPLOYMENT || 'gpt-35-turbo',
};

// Helper function to check if Azure Form Recognizer is configured
export const isFormRecognizerConfigured = (): boolean => {
  return !!(AZURE_FORM_RECOGNIZER_CONFIG.endpoint && AZURE_FORM_RECOGNIZER_CONFIG.apiKey);
};

// Helper function to check if Azure OpenAI is configured
export const isAzureOpenAIConfigured = (): boolean => {
  return !!(AZURE_OPENAI_CONFIG.endpoint && AZURE_OPENAI_CONFIG.apiKey);
};

// Get the base Azure OpenAI endpoint (without deployment path)
export const getAzureOpenAIBaseEndpoint = (): string => {
  const endpoint = AZURE_OPENAI_CONFIG.endpoint;
  // Extract base URL if full deployment URL is provided
  const match = endpoint.match(/(https:\/\/[^\/]+)/);
  return match ? match[1] : endpoint;
};
