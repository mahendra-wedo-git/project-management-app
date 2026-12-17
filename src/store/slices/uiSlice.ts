import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { ToastType } from '../../types/enums';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

interface UiState {
  selectedTabIndex: number;
  isOnline: boolean;
  toast: ToastMessage | null;
}

const initialState: UiState = {
  selectedTabIndex: 0,
  isOnline: true,
  toast: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setSelectedTabIndex(state, action: PayloadAction<number>) {
      state.selectedTabIndex = action.payload;
    },
    setOnlineStatus(state, action: PayloadAction<boolean>) {
      state.isOnline = action.payload;
    },
    showToast(
      state,
      action: PayloadAction<{
        message: string;
        type?: ToastType;
        duration?: number;
      }>,
    ) {
      state.toast = {
        id: String(Date.now()),
        message: action.payload.message,
        type: action.payload.type ?? ToastType.default,
        duration: action.payload.duration ?? 2500,
      };
    },
    hideToast(state) {
      state.toast = null;
    },
    resetUi(state) {
      state.selectedTabIndex = 0;
      state.toast = null;
    },
  },
});

export const {
  setSelectedTabIndex,
  setOnlineStatus,
  showToast,
  hideToast,
  resetUi,
} = uiSlice.actions;

export default uiSlice.reducer;
