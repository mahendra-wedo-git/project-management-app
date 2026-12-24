import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import chatReducer from './slices/chatSlice';
import configReducer from './slices/configSlice';
import cyclesReducer from './slices/cyclesSlice';
import issuesReducer from './slices/issuesSlice';
import modulesReducer from './slices/modulesSlice';
import notificationsReducer from './slices/notificationsSlice';
import pagesReducer from './slices/pagesSlice';
import profileReducer from './slices/profileSlice';
import projectsReducer from './slices/projectsSlice';
import themeReducer from './slices/themeSlice';
import uiReducer from './slices/uiSlice';
import viewsReducer from './slices/viewsSlice';
import worklogReducer from './slices/worklogSlice';
import workspaceReducer from './slices/workspaceSlice';

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    config: configReducer,
    theme: themeReducer,
    auth: authReducer,
    profile: profileReducer,
    workspace: workspaceReducer,
    projects: projectsReducer,
    issues: issuesReducer,
    cycles: cyclesReducer,
    modules: modulesReducer,
    pages: pagesReducer,
    views: viewsReducer,
    worklog: worklogReducer,
    notifications: notificationsReducer,
    chat: chatReducer,
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
