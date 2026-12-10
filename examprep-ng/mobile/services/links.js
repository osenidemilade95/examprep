// Public links used in share messages (results + invites).
export const APP_DOWNLOAD_LINK =
  'https://8080-agrdg5yzcou664c2p63q54qfze.instabox.tech/examprep.html?v=fresh5';

export const resultDeepLink = (sessionId) =>
  sessionId ? `examprepng://result/${sessionId}` : APP_DOWNLOAD_LINK;

export const RESULT_WEB_BASE = 'https://8091-agrdg5yzcou664c2p63q54qfze.instabox.tech';

export const createSharedResult = async (payload) => {
  const res = await fetch(`${RESULT_WEB_BASE}/share-result`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('share failed');
  const data = await res.json();
  return data.url || `${RESULT_WEB_BASE}/r/${data.code}`;
};
