/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('../src/store/bootstrap', () => ({
  resolveAppDependencies: jest.fn(() => Promise.resolve()),
  clearAllAppState: jest.fn(() => Promise.resolve()),
}));

test('renders root App cleanly', async () => {
  jest.useFakeTimers();
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(tree?.toJSON()).toBeTruthy();
  await ReactTestRenderer.act(async () => {
    tree?.unmount();
  });
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});
