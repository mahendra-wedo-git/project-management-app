import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AuthApi } from '../../api/authApi';
import { chatSocketService } from '../../api/chatSocketService';
import { extractErrorMessage } from '../../api/httpClient';
import { StateEnum } from '../../types/enums';
import { StorageService } from '../../utils/storage';
import { googleSignOut } from '../../utils/telemetry';

interface AuthState {
  isBootstrapped: boolean;
  isAuthenticated: boolean;
  sendCodeState: StateEnum;
  validateCodeState: StateEnum;
  googleAuthState: StateEnum;
  signInState: StateEnum;
  signUpState: StateEnum;
  resetPassState: StateEnum;
  error: string | null;
}

const initialState: AuthState = {
  isBootstrapped: false,
  isAuthenticated: false,
  sendCodeState: StateEnum.empty,
  validateCodeState: StateEnum.empty,
  googleAuthState: StateEnum.empty,
  signInState: StateEnum.empty,
  signUpState: StateEnum.empty,
  resetPassState: StateEnum.empty,
  error: null,
};

export const bootstrapAuth = createAsyncThunk(
  'auth/bootstrapAuth',
  async () => {
    const session = await StorageService.loadSession();
    return Boolean(session.accessToken || session.sessionCookie);
  },
);

export const sendMagicCode = createAsyncThunk<void, { email: string }>(
  'auth/sendMagicCode',
  async ({ email }, { rejectWithValue }) => {
    try {
      await AuthApi.sendMagicCode(email);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const validateMagicCode = createAsyncThunk<
  void,
  { email: string; token: string }
>('auth/validateMagicCode', async (params, { rejectWithValue }) => {
  try {
    await AuthApi.validateMagicCode(params);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const signInWithPassword = createAsyncThunk<
  void,
  { email: string; password: string }
>('auth/signInWithPassword', async (params, { rejectWithValue }) => {
  try {
    await AuthApi.signInWithEmailAndPassword(params);
  } catch (err) {
    return rejectWithValue(
      extractErrorMessage(err, 'Failed to sign in. Please try again.'),
    );
  }
});

export const signUpWithPassword = createAsyncThunk<
  void,
  { email: string; password: string }
>('auth/signUpWithPassword', async (params, { rejectWithValue }) => {
  try {
    await AuthApi.signUpWithEmailAndPassword(params);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const signInWithGoogle = createAsyncThunk<
  void,
  { clientId: string | null; credential: string | null }
>('auth/signInWithGoogle', async (params, { rejectWithValue }) => {
  try {
    await AuthApi.googleAuth({
      clientId: params.clientId,
      credential: params.credential,
      medium: 'google',
    });
  } catch (err) {
    return rejectWithValue(
      extractErrorMessage(err, 'Something went wrong, please try again.'),
    );
  }
});

export const sendForgotCode = createAsyncThunk<void, { email: string }>(
  'auth/sendForgotCode',
  async ({ email }, { rejectWithValue }) => {
    try {
      await AuthApi.sendForgotCode(email);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const resetPassword = createAsyncThunk<
  void,
  { password: string; token: string; uid?: string }
>('auth/resetPassword', async (params, { rejectWithValue }) => {
  try {
    await AuthApi.resetPassword(params);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const signOutUser = createAsyncThunk<
  void,
  { skipRemote?: boolean } | undefined
>('auth/signOutUser', async opts => {
  chatSocketService.disconnect();
  if (!opts?.skipRemote) {
    await AuthApi.signOut();
  }
  await googleSignOut();
  await StorageService.clearAuth();
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthenticated(state, action: PayloadAction<boolean>) {
      state.isAuthenticated = action.payload;
    },
    clearAuthErrors(state) {
      state.error = null;
      state.sendCodeState = StateEnum.empty;
      state.validateCodeState = StateEnum.empty;
      state.signInState = StateEnum.empty;
      state.signUpState = StateEnum.empty;
      state.googleAuthState = StateEnum.empty;
      state.resetPassState = StateEnum.empty;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        state.isAuthenticated = action.payload;
        state.isBootstrapped = true;
      })
      .addCase(bootstrapAuth.rejected, state => {
        state.isAuthenticated = false;
        state.isBootstrapped = true;
      })
      .addCase(sendMagicCode.pending, state => {
        state.sendCodeState = StateEnum.loading;
        state.error = null;
      })
      .addCase(sendMagicCode.fulfilled, state => {
        state.sendCodeState = StateEnum.success;
      })
      .addCase(sendMagicCode.rejected, (state, action) => {
        state.sendCodeState = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to send code');
      })
      .addCase(validateMagicCode.pending, state => {
        state.validateCodeState = StateEnum.loading;
        state.error = null;
      })
      .addCase(validateMagicCode.fulfilled, state => {
        state.validateCodeState = StateEnum.success;
        state.isAuthenticated = true;
      })
      .addCase(validateMagicCode.rejected, (state, action) => {
        state.validateCodeState = StateEnum.failed;
        state.error = String(action.payload ?? 'Invalid code');
      })
      .addCase(signInWithPassword.pending, state => {
        state.signInState = StateEnum.loading;
        state.error = null;
      })
      .addCase(signInWithPassword.fulfilled, state => {
        state.signInState = StateEnum.success;
        state.isAuthenticated = true;
      })
      .addCase(signInWithPassword.rejected, (state, action) => {
        state.signInState = StateEnum.failed;
        state.error = String(action.payload ?? 'Sign in failed');
      })
      .addCase(signUpWithPassword.pending, state => {
        state.signUpState = StateEnum.loading;
        state.error = null;
      })
      .addCase(signUpWithPassword.fulfilled, state => {
        state.signUpState = StateEnum.success;
        state.isAuthenticated = true;
      })
      .addCase(signUpWithPassword.rejected, (state, action) => {
        state.signUpState = StateEnum.failed;
        state.error = String(action.payload ?? 'Sign up failed');
      })
      .addCase(signInWithGoogle.pending, state => {
        state.googleAuthState = StateEnum.loading;
        state.error = null;
      })
      .addCase(signInWithGoogle.fulfilled, state => {
        state.googleAuthState = StateEnum.success;
        state.isAuthenticated = true;
      })
      .addCase(signInWithGoogle.rejected, (state, action) => {
        state.googleAuthState = StateEnum.failed;
        state.error = String(action.payload ?? 'Google sign in failed');
      })
      .addCase(sendForgotCode.pending, state => {
        state.sendCodeState = StateEnum.loading;
        state.error = null;
      })
      .addCase(sendForgotCode.fulfilled, state => {
        state.sendCodeState = StateEnum.success;
      })
      .addCase(sendForgotCode.rejected, (state, action) => {
        state.sendCodeState = StateEnum.failed;
        state.error = String(action.payload ?? 'Failed to send reset code');
      })
      .addCase(resetPassword.pending, state => {
        state.resetPassState = StateEnum.loading;
        state.error = null;
      })
      .addCase(resetPassword.fulfilled, state => {
        state.resetPassState = StateEnum.success;
      })
      .addCase(resetPassword.rejected, (state, action) => {
        state.resetPassState = StateEnum.failed;
        state.error = String(action.payload ?? 'Reset password failed');
      })
      .addCase(signOutUser.fulfilled, state => {
        state.isAuthenticated = false;
        state.sendCodeState = StateEnum.empty;
        state.validateCodeState = StateEnum.empty;
        state.signInState = StateEnum.empty;
        state.signUpState = StateEnum.empty;
        state.googleAuthState = StateEnum.empty;
        state.error = null;
      });
  },
});

export const { setAuthenticated, clearAuthErrors } = authSlice.actions;
export default authSlice.reducer;
