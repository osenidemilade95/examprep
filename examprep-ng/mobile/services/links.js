// Public links used in share messages (results + invites).
export const APP_DOWNLOAD_LINK =
  'https://8080-agrdg5yzcou664c2p63q54qfze.instabox.tech/examprep.html?v=fresh5';

export const resultDeepLink = (sessionId) =>
  sessionId ? `examprepng://result/${sessionId}` : APP_DOWNLOAD_LINK;
