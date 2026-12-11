// The whole page sent to another address of the origin, out of the panel's router: the dashboard is
// another application at the same origin (D178). The one place the panel leaves itself.
export const replaceWholePage = (path: string): void => {
  window.location.replace(path);
};
