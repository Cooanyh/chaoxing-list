import { gmXmlhttpRequest } from './gm.js';
import { delay } from './storage.js';

export const gmFetch = (url, options = {}) => {
  return new Promise((resolve, reject) => {
    gmXmlhttpRequest({
      method: options.method || 'GET',
      url,
      headers: options.headers || {},
      data: options.data,
      responseType: options.responseType || 'text',
      timeout: options.timeout || 15000,
      onload: (response) => {
        if (response.status >= 200 && response.status < 300) {
          resolve(response);
        } else {
          const error = new Error(`Request failed: ${response.status}`);
          error.status = response.status;
          reject(error);
        }
      },
      onerror: (error) => reject(error),
      ontimeout: () => reject(new Error('Request timeout'))
    });
  });
};

export const gmFetchWithRetry = async (url, options = {}, retries = 1) => {
  let attempt = 0;
  while (true) {
    try {
      return await gmFetch(url, options);
    } catch (error) {
      const status = Number(error?.status);
      const retryable =
        !Number.isFinite(status) || status === 0 || status === 408 || status === 429 || status >= 500;
      if (!retryable || attempt >= retries) throw error;
      await delay(status === 429 ? 1200 : 350 * (attempt + 1));
      attempt += 1;
    }
  }
};

export const isRateLimitOrCaptchaResponse = (status, bodyText = '') => {
  const text = String(bodyText || '');
  return (
    status === 429 ||
    status === 403 ||
    /验证码|访问过于频繁|请求过于频繁|系统繁忙|captcha|verify/i.test(text)
  );
};
