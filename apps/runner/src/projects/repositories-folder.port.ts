// The folder of the clones on the Runner's machine, where FolderCheckout looks for the repository of
// each project by its git remote. The Runner process asks the API for the repositories folder set on
// the Projects page (ApiRepositoriesFolder); the Runner's own configuration is the next one (D9).
export abstract class RepositoriesFolder {
  // The folder, as the human set it; null while none is.
  abstract path(): Promise<string | null>;
}
