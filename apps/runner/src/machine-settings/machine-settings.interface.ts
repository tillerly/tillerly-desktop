// Where a session never writes on this machine, whatever its settings add (CacheFolderUtils): the
// person's home, the Runner's data directory, and the folders the settings deny reading.
export interface ProtectedPlaces {
  home: string;
  dataDir: string;
  noRead: readonly string[];
}
