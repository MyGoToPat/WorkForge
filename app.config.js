const baseConfig = require('./app.json');

module.exports = ({ config }) => {
  // Get the domain from environment variable or use a fallback
  const replitDevDomain = process.env.REPLIT_DEV_DOMAIN;
  const replitInternalDomain = process.env.REPLIT_INTERNAL_APP_DOMAIN;
  
  // For development, use REPLIT_DEV_DOMAIN with :5000 port
  // For production, use REPLIT_INTERNAL_APP_DOMAIN
  let apiDomain = '';
  if (replitDevDomain) {
    apiDomain = `${replitDevDomain}:5000`;
  } else if (replitInternalDomain) {
    apiDomain = replitInternalDomain;
  }
  
  return {
    ...baseConfig.expo,
    extra: {
      ...baseConfig.expo?.extra,
      // This will be available via expo-constants in the app
      apiDomain: apiDomain,
    },
  };
};
