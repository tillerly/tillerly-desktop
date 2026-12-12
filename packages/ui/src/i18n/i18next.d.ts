// The package's i18next typed by its own bundle, for the package's own typecheck only.
//
// No application's program reads this file: an application types every namespace, `ui` included.
import 'i18next';
import type { ui } from './en';

// The package typechecked alone (its own tsconfig.json) knows its own bundle only. An application
// that renders it declares its own resources, UI_NAMESPACE among them: this file is in no
// application's program, since nothing imports it.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'ui';
    resources: { ui: typeof ui };
  }
}
