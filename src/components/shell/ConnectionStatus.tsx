type ConnectionState = "checking" | "connected" | "offline";

const labels: Record<ConnectionState, string> = {
  checking: "Checking connection",
  connected: "Live connection",
  offline: "Offline mode",
};

export function ConnectionStatus({ state }: Readonly<{ state: ConnectionState }>) {
  return (
    <div className={`connection-status connection-status--${state}`} role="status" aria-live="polite">
      <span className="connection-status__dot" aria-hidden="true" />
      <span>{labels[state]}</span>
    </div>
  );
}

export type { ConnectionState };
