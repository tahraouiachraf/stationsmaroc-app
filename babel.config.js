module.exports = function (api) {
  const isProduction = process.env.NODE_ENV === 'production';
  api.cache.using(() => isProduction);
  return {
    presets: ['babel-preset-expo'],
    // Les builds de production ne journalisent rien (les erreurs axios contiennent le jeton Bearer).
    plugins: isProduction ? ['transform-remove-console'] : [],
  };
};
