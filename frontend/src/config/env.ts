export const env = {
  // 'api' connects to your backend / AWS API Gateway REST API; 'local' uses empty-initial local persistence without dummy data
  apiMode: (import.meta.env.VITE_API_MODE || 'local') as 'local' | 'api',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  authMode: (import.meta.env.VITE_AUTH_MODE || 'local') as 'local' | 'cognito',
  awsRegion: import.meta.env.VITE_AWS_REGION || 'us-east-1',
  cognitoUserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || '',
  cognitoClientId: import.meta.env.VITE_COGNITO_CLIENT_ID || '',
  cognitoDomain: import.meta.env.VITE_COGNITO_DOMAIN || '',
  weatherApiUrl: import.meta.env.VITE_WEATHER_API_URL || '',
  aiInspectionApiUrl: import.meta.env.VITE_AI_INSPECTION_API_URL || '',
  s3BucketUrl: import.meta.env.VITE_S3_BUCKET_URL || '',
};

export const isWeatherConfigured = Boolean(env.weatherApiUrl);
export const isAiInspectionConfigured = Boolean(env.aiInspectionApiUrl);
export const isCognitoConfigured = Boolean(
  env.authMode === 'cognito' && env.cognitoUserPoolId && env.cognitoClientId
);
