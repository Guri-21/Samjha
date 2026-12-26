module.exports = {
  preset: 'jest-expo',
  // The website's code is tested too, through the app.
  roots: ['<rootDir>', '<rootDir>/../src'],
  modulePaths: ['<rootDir>/node_modules'],
  // Named .spec.js so that `npm test` in the main folder does not pick them up.
  testMatch: ['**/__tests__/*.spec.js'],
};
