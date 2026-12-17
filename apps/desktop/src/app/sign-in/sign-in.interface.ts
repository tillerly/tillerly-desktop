// A desktop sign-in held by the main process: its token, and the control plane that issued it, the only
// one it is ever sent to.
export interface HeldSignIn {
  token: string;
  controlPlane: string;
}
