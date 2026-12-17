import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { HttpMethod, PageFilters, StateEnum } from '../../types/enums';
import type { PageBlockItem, PageItem } from '../../types/models';
import { extractList } from '../../utils/issueNormalizer';

interface PagesState {
  selectedFilter: PageFilters;
  pagesByFilter: Record<PageFilters, PageItem[]>;
  blocks: PageBlockItem[];
  pagesStatus: StateEnum;
  blocksStatus: StateEnum;
  error: string | null;
}

const initialState: PagesState = {
  selectedFilter: PageFilters.all,
  pagesByFilter: {
    [PageFilters.all]: [],
    [PageFilters.recent]: [],
    [PageFilters.favourites]: [],
    [PageFilters.createdByMe]: [],
    [PageFilters.createdByOthers]: [],
  },
  blocks: [],
  pagesStatus: StateEnum.empty,
  blocksStatus: StateEnum.empty,
  error: null,
};

function getPageFilterQuery(filter: PageFilters): string {
  switch (filter) {
    case PageFilters.recent:
      return '?page_view=recent';
    case PageFilters.favourites:
      return '?page_view=favorite';
    case PageFilters.createdByMe:
      return '?page_view=created_by_me';
    case PageFilters.createdByOthers:
      return '?page_view=created_by_other';
    default:
      return '?page_view=all';
  }
}

export const fetchPages = createAsyncThunk<
  { filter: PageFilters; list: PageItem[] },
  { slug: string; projectId: string; filter?: PageFilters }
>(
  'pages/fetchPages',
  async ({ slug, projectId, filter }, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { pages: PagesState };
      const activeFilter = filter ?? state.pages.selectedFilter;
      const res = await apiRequest({
        url: `${APIs.getPages(slug, projectId)}${getPageFilterQuery(activeFilter)}`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      let list: PageItem[] = [];
      if (activeFilter === PageFilters.recent && res.data && !Array.isArray(res.data)) {
        Object.values(res.data).forEach(group => {
          if (Array.isArray(group)) list.push(...group);
        });
      } else {
        list = extractList<PageItem>(res.data);
      }
      return { filter: activeFilter, list };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const createPage = createAsyncThunk<
  PageItem,
  { slug: string; projectId: string; name: string; access?: number }
>(
  'pages/createPage',
  async ({ slug, projectId, name, access = 0 }, { dispatch, rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.getPages(slug, projectId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { name, access },
      });
      await dispatch(fetchPages({ slug, projectId }));
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const updatePage = createAsyncThunk<
  PageItem,
  { slug: string; projectId: string; pageId: string; data: Record<string, any> }
>(
  'pages/updatePage',
  async ({ slug, projectId, pageId, data }, { dispatch, rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: `${APIs.getPages(slug, projectId)}${pageId}/`,
        method: HttpMethod.patch,
        hasAuth: true,
        data,
      });
      await dispatch(fetchPages({ slug, projectId }));
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const deletePage = createAsyncThunk<
  string,
  { slug: string; projectId: string; pageId: string }
>(
  'pages/deletePage',
  async ({ slug, projectId, pageId }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.getPages(slug, projectId)}${pageId}/`,
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      await dispatch(fetchPages({ slug, projectId }));
      return pageId;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const toggleFavoritePage = createAsyncThunk<
  void,
  { slug: string; projectId: string; pageId: string; isFavorite: boolean }
>(
  'pages/toggleFavoritePage',
  async ({ slug, projectId, pageId, isFavorite }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.favouritePage(slug, projectId);
      await apiRequest({
        url: isFavorite ? `${base}${pageId}/` : base,
        method: isFavorite ? HttpMethod.delete : HttpMethod.post,
        hasAuth: true,
        hasBody: !isFavorite,
        data: isFavorite ? undefined : { page: pageId },
      });
      await dispatch(fetchPages({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchPageBlocks = createAsyncThunk<
  PageBlockItem[],
  { slug: string; projectId: string; pageId: string }
>(
  'pages/fetchPageBlocks',
  async ({ slug, projectId, pageId }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.pageBlocks(slug, projectId, pageId),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return extractList<PageBlockItem>(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const mutatePageBlock = createAsyncThunk<
  void,
  {
    slug: string;
    projectId: string;
    pageId: string;
    method: HttpMethod;
    blockId?: string;
    name?: string;
    description?: string;
  }
>(
  'pages/mutatePageBlock',
  async (
    { slug, projectId, pageId, method, blockId, name, description },
    { dispatch, rejectWithValue },
  ) => {
    try {
      const url = blockId
        ? APIs.pageBlockDetail(slug, projectId, pageId, blockId)
        : APIs.pageBlocks(slug, projectId, pageId);
      const data =
        method === HttpMethod.delete
          ? undefined
          : {
              name,
              description: {
                type: 'doc',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ text: description ?? '', type: 'text' }],
                  },
                ],
              },
            };
      await apiRequest({
        url,
        method,
        hasAuth: true,
        hasBody: method !== HttpMethod.delete,
        data,
      });
      await dispatch(fetchPageBlocks({ slug, projectId, pageId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const convertBlockToIssue = createAsyncThunk<
  void,
  { slug: string; projectId: string; pageId: string; blockId: string }
>(
  'pages/convertBlockToIssue',
  async ({ slug, projectId, pageId, blockId }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.pageBlockDetail(slug, projectId, pageId, blockId)}issues/`,
        method: HttpMethod.post,
        hasAuth: true,
        data: {},
      });
      await dispatch(fetchPageBlocks({ slug, projectId, pageId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const pagesSlice = createSlice({
  name: 'pages',
  initialState,
  reducers: {
    setPageFilter(state, action: PayloadAction<PageFilters>) {
      state.selectedFilter = action.payload;
    },
    clearPagesState(state) {
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchPages.pending, state => {
        state.pagesStatus = StateEnum.loading;
      })
      .addCase(fetchPages.fulfilled, (state, action) => {
        state.selectedFilter = action.payload.filter;
        state.pagesByFilter[action.payload.filter] = action.payload.list;
        state.pagesStatus = StateEnum.success;
      })
      .addCase(fetchPages.rejected, (state, action) => {
        state.pagesStatus = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to fetch pages');
      })
      .addCase(fetchPageBlocks.pending, state => {
        state.blocksStatus = StateEnum.loading;
      })
      .addCase(fetchPageBlocks.fulfilled, (state, action) => {
        state.blocks = action.payload;
        state.blocksStatus = StateEnum.success;
      })
      .addCase(fetchPageBlocks.rejected, state => {
        state.blocksStatus = StateEnum.error;
      });
  },
});

export const { setPageFilter, clearPagesState } = pagesSlice.actions;
export default pagesSlice.reducer;
