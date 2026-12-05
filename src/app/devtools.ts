declare const __DEV_TOOLS__: boolean | undefined;

/**
 * R32: false in the release build (`npm run build:release`, the one itch.io gets), true everywhere else.
 * The dev tools are the `?debug=`, `?film=` and `?bot=` switches and the playtest timings in Settings;
 * the release build leaves them out, code and all. Where nothing defines the flag (a plain script), they stay on.
 */
export const DEV_TOOLS: boolean = typeof __DEV_TOOLS__ === 'undefined' ? true : __DEV_TOOLS__;
