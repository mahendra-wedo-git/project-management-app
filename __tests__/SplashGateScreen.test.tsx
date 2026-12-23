import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { resolveAppDependencies } from '../src/store/bootstrap';
import { SplashGateScreen } from '../src/screens/auth/SplashGateScreen';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ reset: jest.fn() }),
  createNavigationContainerRef: () => ({
    isReady: jest.fn(() => false),
    getCurrentRoute: jest.fn(() => null),
    navigate: jest.fn(),
    reset: jest.fn(),
  }),
}));

jest.mock('../src/store/hooks', () => ({
  useAppDispatch: () => jest.fn(),
  useAppSelector: (selector: (state: object) => unknown) =>
    selector({
      auth: { isAuthenticated: false, isBootstrapped: false },
      profile: { getProfileState: 'idle' },
    }),
  useTheme: () => ({ primaryBackgroundDefaultColor: '#101416' }),
}));

jest.mock('../src/store/bootstrap', () => ({
  resolveAppDependencies: jest.fn(),
}));

jest.mock('../src/store/store', () => ({
  store: { getState: jest.fn() },
}));

jest.mock('../src/components/TimelyLogoSpinner', () => ({
  TimelySplashView: () => null,
}));

jest.mock('../src/components/ErrorState', () => {
  const ReactModule = require('react');
  const { Text: NativeText } = require('react-native');
  return {
    ErrorState: ({ message, onRetry }: { message: string; onRetry: () => void }) =>
      ReactModule.createElement(NativeText, { onPress: onRetry }, message),
  };
});

test('shows a retryable error when startup dependencies reject', async () => {
  const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.useFakeTimers();
  jest.mocked(resolveAppDependencies).mockRejectedValue(new Error('Storage failed'));

  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = ReactTestRenderer.create(<SplashGateScreen />);
    await Promise.resolve();
  });

  expect(tree?.root.findByType(Text).props.children).toBe(
    "The app couldn't start. Please try again.",
  );
  expect(errorSpy).toHaveBeenCalledWith(
    'App startup failed',
    expect.any(Error),
  );

  await act(async () => {
    tree?.unmount();
  });
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
  errorSpy.mockRestore();
});

test('shows a server timeout message when startup does not finish', async () => {
  const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.useFakeTimers();
  jest.mocked(resolveAppDependencies).mockReturnValue(new Promise(() => {}));

  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = ReactTestRenderer.create(<SplashGateScreen />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(30_000);
  });

  expect(tree?.root.findByType(Text).props.children).toBe(
    'The server is taking too long to respond. Please try again.',
  );
  expect(errorSpy).toHaveBeenCalledWith(
    'App startup failed',
    expect.objectContaining({ message: 'App startup timed out' }),
  );

  await act(async () => {
    tree?.unmount();
  });
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
  errorSpy.mockRestore();
});
