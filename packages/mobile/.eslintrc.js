module.exports = {
  extends: ['expo'],
  env: {
    node: true,
  },
  parserOptions: {
    ecmaVersion: 'latest',
  },
  ignorePatterns: ['/dist/*', '/.expo/*', '/node_modules/*'],
  rules: {
    'import/namespace': 'off',
  },
};
