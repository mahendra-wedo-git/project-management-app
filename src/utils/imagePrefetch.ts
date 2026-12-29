import { useEffect, useState } from 'react';
import { Image, type ImageURISource } from 'react-native';
import { getBaseApi, resolveAssetUrl } from '../api/endpoints';
import { authHeaders } from '../api/httpClient';
import type { UserProfile } from '../types/models';

const completedUrls = new Set<string>();
const inFlightUrls = new Map<string, Promise<void>>();
const listenersByUrl = new Map<string, Set<() => void>>();

function isRemoteRasterUrl(uri: string): boolean {
  if (!uri.startsWith('http://') && !uri.startsWith('https://')) {
    return false;
  }
  return !/\.svg(\?|$)/i.test(uri);
}

function isPublicStaticAsset(uri: string): boolean {
  return uri.includes('/api/assets/v2/static/') || uri.includes('/uploads/');
}

function notifyUrlListeners(uri: string): void {
  const listeners = listenersByUrl.get(uri);
  if (!listeners) {
    return;
  }
  listenersByUrl.delete(uri);
  listeners.forEach(fn => fn());
}

/**
 * Builds an ImageURISource that prefers the platform HTTP/disk cache
 * and attaches auth headers only for protected self-hosted/API assets.
 * Public static assets omit auth headers so they share a single cache entry
 * with Image.prefetch and never trigger duplicate downloads.
 */
export function buildCachedImageSource(uri: string): ImageURISource {
  const base = getBaseApi();
  if (base && uri.startsWith(base) && !isPublicStaticAsset(uri)) {
    return {
      uri,
      cache: 'force-cache',
      headers: authHeaders(),
    };
  }
  return {
    uri,
    cache: 'force-cache',
  };
}

/**
 * Single-flight prefetch: ensures only ONE native HTTP request runs per remote
 * raster URL even when 15+ avatars or cards mount simultaneously.
 */
export function prefetchImageUrl(rawUrl?: string | null): Promise<void> {
  const uri = resolveAssetUrl(rawUrl);
  if (!uri || !isRemoteRasterUrl(uri) || completedUrls.has(uri)) {
    return Promise.resolve();
  }
  if (typeof Image?.prefetch !== 'function') {
    completedUrls.add(uri);
    return Promise.resolve();
  }

  const existing = inFlightUrls.get(uri);
  if (existing) {
    return existing;
  }

  const promise = Promise.resolve(Image.prefetch(uri))
    .catch(() => false)
    .then(() => {
      inFlightUrls.delete(uri);
      completedUrls.add(uri);
      notifyUrlListeners(uri);
    });

  inFlightUrls.set(uri, promise);
  return promise;
}

/**
 * Returns `uri` immediately once ready in cache, or `null` while the single
 * shared prefetch request for that URL is in flight. Eliminates N-way parallel
 * stampedes for large avatars/covers (e.g. 2.8 MB JPEGs).
 */
export function useCoalescedImageUri(uri?: string | null): string | null {
  const shouldCoalesce = Boolean(
    uri &&
      isRemoteRasterUrl(uri) &&
      isPublicStaticAsset(uri) &&
      typeof Image?.prefetch === 'function',
  );
  const [ready, setReady] = useState<boolean>(
    () => !shouldCoalesce || (uri ? completedUrls.has(uri) : true),
  );

  useEffect(() => {
    if (!uri || !shouldCoalesce || completedUrls.has(uri)) {
      setReady(true);
      return;
    }

    setReady(false);
    let active = true;
    const onDone = () => {
      if (active) {
        setReady(true);
      }
    };

    let listeners = listenersByUrl.get(uri);
    if (!listeners) {
      listeners = new Set();
      listenersByUrl.set(uri, listeners);
    }
    listeners.add(onDone);
    prefetchImageUrl(uri);

    return () => {
      active = false;
      const current = listenersByUrl.get(uri);
      if (current) {
        current.delete(onDone);
        if (current.size === 0) {
          listenersByUrl.delete(uri);
        }
      }
    };
  }, [shouldCoalesce, uri]);

  if (!uri) {
    return null;
  }
  return ready || !shouldCoalesce || completedUrls.has(uri) ? uri : null;
}

/**
 * Prefetches the signed-in user's avatar and cover banner so Settings and
 * Profile screens render them immediately instead of fetching on tab open.
 */
export function prefetchProfileImages(
  profile?: Partial<UserProfile> | null,
): void {
  if (!profile) {
    return;
  }
  prefetchImageUrl(profile.avatar_url || profile.avatar);
  prefetchImageUrl(profile.cover_image_url || profile.cover_image);
}

export function clearPrefetchedImages(): void {
  completedUrls.clear();
  inFlightUrls.clear();
  listenersByUrl.clear();
}
