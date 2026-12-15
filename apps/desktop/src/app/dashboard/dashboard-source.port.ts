// Where the dashboard's pages and files come from (D180): the bundle built into the application, or
// Vite's server in development. A path that is no file of it is answered with its index.html,
// whose router reads the path.
export abstract class DashboardSource {
  abstract page(url: URL): Promise<Response>;
}
