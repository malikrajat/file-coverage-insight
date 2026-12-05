module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: [
    '**/__tests__/**/*.ts',
    '**/?(*.)+(spec|test).ts',
    '**/test/**/*.test.ts'
  ],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/*.test.ts',
    '!src/**/__tests__/**',
    '!src/test/**',
    '!src/extension.ts', // Exclude main extension file (hard to test)
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  // Regression floors, not aspirations: each value sits a couple of points below the
  // coverage measured on the current suite (statements 65.6, branches 49.2, functions 72.8,
  // lines 65.6), so `npm run test:coverage` passes today and fails if coverage drops.
  //
  // Deliberately a single `global` group: jest excludes files matched by a per-path group
  // from the global aggregate, which makes the two numbers impossible to compare by eye.
  // Raise these floors as coverage improves, or add per-path groups once every module has
  // its own suite.
  coverageThreshold: {
    global: {
      branches: 46,
      functions: 68,
      lines: 62,
      statements: 62
    }
  },
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  testTimeout: 10000,
  verbose: true,
  // Coverage is opt-in (`npm test -- --coverage`) so that a plain test run does not
  // fail on the coverage thresholds below.
  collectCoverage: false,
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1'
  }
};
