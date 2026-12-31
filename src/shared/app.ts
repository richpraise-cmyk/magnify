// Product facts used by the window, the About page and the feedback buttons.
export const APP_NAME = 'Magnify'
export const APP_TAGLINE = 'Presentation software for live worship'
/** Where beta testers send feedback. Change this one line to point at your own issue tracker or form. */
export const FEEDBACK_URL = 'https://github.com/richpraise-cmyk/magnify/issues/new/choose'
export const HOME_URL = 'https://github.com/richpraise-cmyk/magnify'

export interface AppInfo {
  version: string
  platform: string
  arch: string
  electron: string
  chrome: string
  dataDir: string
  logFile: string
  isPackaged: boolean
}
