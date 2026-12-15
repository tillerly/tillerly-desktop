// An event the control plane pushed: its name and its data (JSON), as its transport delivered it — on
// HTTP, an event of the stream, its data lines joined.
export interface ControlPlaneEvent {
  type: string;
  data: string;
}

// The complete events of what the stream sent so far, and the start of the next one.
export interface ParsedSse {
  events: ControlPlaneEvent[];
  rest: string;
}
