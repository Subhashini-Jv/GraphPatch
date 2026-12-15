export const polyglot = (file = '') => /\.py$/.test(file) ? 'python' : /\.(js|jsx|mjs|cjs)$/.test(file) ? 'javascript' : 'java'
