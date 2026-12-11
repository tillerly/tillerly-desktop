// The whole page sent to another address of the origin, out of the dashboard's router: the control
// panel is another application at the same origin (D178). The one place the dashboard leaves itself.
export const replaceWholePage = (path: string): void => {
  window.location.replace(path);
};
