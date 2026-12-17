import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { HttpMethod, StateEnum } from '../../types/enums';
import type { ViewItem } from '../../types/models';
import { extractList } from '../../utils/issueNormalizer';

interface ViewsState {
  views: ViewItem[];
  viewDetail: ViewItem | null;
  status: StateEnum;
  detailStatus: StateEnum;
  error: string | null;
}

const initialState: ViewsState = {
  views: [],
  viewDetail: null,
  status: StateEnum.empty,
  detailStatus: StateEnum.empty,
  error: null,
};

export const fetchViews = createAsyncThunk<
  ViewItem[],
  { slug: string; projectId: string }
>('views/fetchViews', async ({ slug, projectId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.views(slug, projectId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return extractList<ViewItem>(res.data);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const createView = createAsyncThunk<
  ViewItem,
  { slug: string; projectId: string; data: Record<string, any> }
>('views/createView', async ({ slug, projectId, data }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.views(slug, projectId),
      method: HttpMethod.post,
      hasAuth: true,
      data,
    });
    return res.data;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const updateView = createAsyncThunk<
  ViewItem,
  { slug: string; projectId: string; viewId: string; data: Record<string, any> }
>(
  'views/updateView',
  async ({ slug, projectId, viewId, data }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: `${APIs.views(slug, projectId)}${viewId}/`,
        method: HttpMethod.patch,
        hasAuth: true,
        data,
      });
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const deleteView = createAsyncThunk<
  string,
  { slug: string; projectId: string; viewId: string }
>('views/deleteView', async ({ slug, projectId, viewId }, { rejectWithValue }) => {
  try {
    await apiRequest({
      url: `${APIs.views(slug, projectId)}${viewId}/`,
      method: HttpMethod.delete,
      hasAuth: true,
      hasBody: false,
    });
    return viewId;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const toggleFavoriteView = createAsyncThunk<
  void,
  { slug: string; projectId: string; viewId: string; isFavorite: boolean }
>(
  'views/toggleFavoriteView',
  async ({ slug, projectId, viewId, isFavorite }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.viewsFavourite(slug, projectId);
      await apiRequest({
        url: isFavorite ? `${base}${viewId}/` : base,
        method: isFavorite ? HttpMethod.delete : HttpMethod.post,
        hasAuth: true,
        hasBody: !isFavorite,
        data: isFavorite ? undefined : { view: viewId },
      });
      await dispatch(fetchViews({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchViewDetail = createAsyncThunk<
  ViewItem,
  { slug: string; projectId: string; viewId: string }
>(
  'views/fetchViewDetail',
  async ({ slug, projectId, viewId }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: `${APIs.views(slug, projectId)}${viewId}/`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const viewsSlice = createSlice({
  name: 'views',
  initialState,
  reducers: {
    clearViewsState(state) {
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchViews.pending, state => {
        state.status = StateEnum.loading;
      })
      .addCase(fetchViews.fulfilled, (state, action) => {
        state.views = action.payload;
        state.status = StateEnum.success;
      })
      .addCase(fetchViews.rejected, (state, action) => {
        state.status = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to fetch views');
      })
      .addCase(createView.fulfilled, (state, action) => {
        state.views.push(action.payload);
      })
      .addCase(updateView.fulfilled, (state, action) => {
        state.views = state.views.map(v =>
          v.id === action.payload.id ? action.payload : v,
        );
        if (state.viewDetail?.id === action.payload.id) {
          state.viewDetail = action.payload;
        }
      })
      .addCase(deleteView.fulfilled, (state, action) => {
        state.views = state.views.filter(v => v.id !== action.payload);
      })
      .addCase(fetchViewDetail.pending, state => {
        state.detailStatus = StateEnum.loading;
      })
      .addCase(fetchViewDetail.fulfilled, (state, action) => {
        state.viewDetail = action.payload;
        state.detailStatus = StateEnum.success;
      })
      .addCase(fetchViewDetail.rejected, state => {
        state.detailStatus = StateEnum.error;
      });
  },
});

export const { clearViewsState } = viewsSlice.actions;
export default viewsSlice.reducer;
