/**
 * InnerTube Client Registry & VisitorData Manager
 *
 * Clean-room TypeScript implementation inspired by Square (https://github.com/Lelonio/Square)
 * and Metrolist InnerTube client fallback strategies.
 * Uses no-PoToken anonymous InnerTube clients in priority order for reliable direct audio streams.
 */

export interface InnerTubeClientSpec {
  id: string;
  clientName: string;
  clientId: string;
  clientVersion: string;
  apiHost: string;
  userAgent: string;
  osName?: string;
  osVersion?: string;
  deviceMake?: string;
  deviceModel?: string;
  androidSdkVersion?: number;
  platform?: string;
  includeUserAgentInContext?: boolean;
  isEmbedded?: boolean;
  needsWarmupProbe?: boolean;
}

export const WEB_REMIX_CLIENT: InnerTubeClientSpec = {
  id: 'WEB_REMIX',
  clientName: 'WEB_REMIX',
  clientId: '67',
  clientVersion: '1.20260114.03.00',
  apiHost: 'https://music.youtube.com',
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0',
  platform: 'DESKTOP',
};

/**
 * Ordered roster of anonymous InnerTube player clients that return direct playable
 * adaptive audio URLs without requiring a PoToken.
 */
export const PLAYER_CLIENTS: InnerTubeClientSpec[] = [
  {
    id: 'ANDROID_VR_1_65',
    clientName: 'ANDROID_VR',
    clientId: '28',
    clientVersion: '1.65.10',
    apiHost: 'https://www.youtube.com',
    userAgent:
      'com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    osName: 'Android',
    osVersion: '12L',
    deviceMake: 'Oculus',
    deviceModel: 'Quest 3',
    androidSdkVersion: 32,
    includeUserAgentInContext: true,
  },
  {
    id: 'VISIONOS',
    clientName: 'VISIONOS',
    clientId: '101',
    clientVersion: '0.1',
    apiHost: 'https://www.youtube.com',
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    osName: 'visionOS',
    osVersion: '1.3.21O771',
    deviceMake: 'Apple',
    deviceModel: 'RealityDevice14,1',
  },
  {
    id: 'IOS',
    clientName: 'IOS',
    clientId: '5',
    clientVersion: '21.03.1',
    apiHost: 'https://www.youtube.com',
    userAgent:
      'com.google.ios.youtube/21.03.1 (iPhone16,2; U; CPU iOS 18_2 like Mac OS X;)',
    osName: 'iOS',
    osVersion: '18.2.22C152',
    deviceMake: 'Apple',
    deviceModel: 'iPhone16,2',
  },
  {
    id: 'ANDROID_VR_1_43',
    clientName: 'ANDROID_VR',
    clientId: '28',
    clientVersion: '1.43.32',
    apiHost: 'https://www.youtube.com',
    userAgent:
      'com.google.android.apps.youtube.vr.oculus/1.43.32 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    osName: 'Android',
    osVersion: '12L',
    deviceMake: 'Oculus',
    deviceModel: 'Quest 3',
    androidSdkVersion: 32,
    includeUserAgentInContext: true,
  },
  {
    id: 'ANDROID_NO_SDK',
    clientName: 'ANDROID',
    clientId: '3',
    clientVersion: '21.03.38',
    apiHost: 'https://www.youtube.com',
    userAgent: 'com.google.android.youtube/21.03.38 (Linux; U; Android 14) gzip',
    osName: 'Android',
    osVersion: '14',
    androidSdkVersion: 34,
  },
  {
    id: 'TVHTML5_SAMSUNG',
    clientName: 'TVHTML5',
    clientId: '7',
    clientVersion: '5.20260707',
    apiHost: 'https://www.youtube.com',
    userAgent:
      'Mozilla/5.0 (SMART-TV; Linux; Tizen 2.4.0) AppleWebKit/538.1 (KHTML, like Gecko) Version/2.4.0 TV Safari/538.1',
    osName: 'Tizen',
    osVersion: '2.4.0',
    deviceMake: 'Samsung',
    deviceModel: 'UKS9800',
    includeUserAgentInContext: true,
    needsWarmupProbe: true,
  },
  {
    id: 'TVHTML5_EMBEDDED',
    clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
    clientId: '85',
    clientVersion: '2.0',
    apiHost: 'https://www.youtube.com',
    userAgent:
      'Mozilla/5.0 (SMART-TV; Linux; Tizen 2.4.0) AppleWebKit/538.1 (KHTML, like Gecko) Version/2.4.0 TV Safari/538.1',
    isEmbedded: true,
    needsWarmupProbe: true,
  },
];

let cachedVisitorData: string | null = null;
let visitorDataFetchedAt = 0;
let visitorDataInFlight: Promise<string | null> | null = null;
const VISITOR_DATA_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

/**
 * Fetch and cache an anonymous YouTube Music visitorData token from sw.js_data.
 * Strips the 5-byte XSSI prefix `)]}'\n` and locates the `Cg[ts]...` visitor ID.
 */
export async function getVisitorData(forceRefresh = false): Promise<string | null> {
  const now = Date.now();
  if (!forceRefresh && cachedVisitorData && now - visitorDataFetchedAt < VISITOR_DATA_TTL_MS) {
    return cachedVisitorData;
  }

  if (visitorDataInFlight) {
    return visitorDataInFlight;
  }

  visitorDataInFlight = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);

      const res = await fetch('https://music.youtube.com/sw.js_data', {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'User-Agent': WEB_REMIX_CLIENT.userAgent,
          Accept: 'application/json, text/plain, */*',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      clearTimeout(timer);

      if (!res.ok) return cachedVisitorData;
      const raw = await res.text();
      const cleaned = raw.startsWith(")]}'") ? raw.slice(raw.indexOf('\n') + 1) : raw;

      try {
        const parsed = JSON.parse(cleaned);
        const bucket = parsed?.[0]?.[2];
        if (Array.isArray(bucket)) {
          for (const item of bucket) {
            if (typeof item === 'string' && /^Cg[ts]/.test(item)) {
              cachedVisitorData = item;
              visitorDataFetchedAt = Date.now();
              return item;
            }
          }
        }
      } catch {
        // Fallback regex scan if structure varies
        const match = cleaned.match(/"(Cg[ts][A-Za-z0-9_%-]{10,})"/);
        if (match?.[1]) {
          cachedVisitorData = match[1];
          visitorDataFetchedAt = Date.now();
          return match[1];
        }
      }
      return cachedVisitorData;
    } catch {
      return cachedVisitorData;
    } finally {
      visitorDataInFlight = null;
    }
  })();

  return visitorDataInFlight;
}

export function buildClientContext(
  spec: InnerTubeClientSpec,
  options?: { gl?: string; hl?: string; visitorData?: string | null; videoId?: string }
) {
  const client: Record<string, any> = {
    clientName: spec.clientName,
    clientVersion: spec.clientVersion,
    hl: options?.hl || 'en',
    gl: options?.gl || 'US',
    utcOffsetMinutes: 0,
  };

  if (spec.osName) client.osName = spec.osName;
  if (spec.osVersion) client.osVersion = spec.osVersion;
  if (spec.deviceMake) client.deviceMake = spec.deviceMake;
  if (spec.deviceModel) client.deviceModel = spec.deviceModel;
  if (spec.androidSdkVersion) client.androidSdkVersion = spec.androidSdkVersion;
  if (spec.platform) client.platform = spec.platform;
  if (spec.includeUserAgentInContext) client.userAgent = spec.userAgent;
  if (options?.visitorData) client.visitorData = options.visitorData;

  const context: Record<string, any> = { client };

  if (spec.isEmbedded && options?.videoId) {
    context.thirdParty = {
      embedUrl: `https://www.youtube.com/watch?v=${options.videoId}`,
    };
  }

  return context;
}

export function buildInnerTubeHeaders(
  spec: InnerTubeClientSpec,
  visitorData?: string | null
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': spec.userAgent,
    'X-Goog-Api-Format-Version': '1',
    'X-YouTube-Client-Name': spec.clientId,
    'X-YouTube-Client-Version': spec.clientVersion,
    Origin: spec.apiHost,
    'X-Origin': spec.apiHost,
    Referer: `${spec.apiHost}/`,
    'Accept-Language': 'en-US,en;q=0.9',
  };

  if (visitorData) {
    headers['X-Goog-Visitor-Id'] = visitorData;
  }

  return headers;
}
