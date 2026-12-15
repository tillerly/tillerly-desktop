import { app } from './en/app';

// The Runner app's words (D157): one namespace, English first — another language would be a folder
// beside en/ whose bundle satisfies its shape.
export const APP_NAMESPACE = 'app';
export const APP_LANGUAGE = 'en';
export const APP_RESOURCES = { en: { app } };
